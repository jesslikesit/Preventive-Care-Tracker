const conditionPhrases = new Map([
  ["diabetes","diabetes"],["diagnosed diabetes","diabetes"],
  ["type 2 diabetes","type2"],["t2dm","type2"],
  ["pregnant","pregnant"],["immunocompromised","immunocompromised"],
  ["chronic kidney disease","kidney"],["ckd","kidney"],
  ["statin","statin"],["metformin","metformin"],["warfarin","warfarin"],
  ["ace inhibitor or arb","ace"],["diuretic","diuretic"],
  ["treated hypothyroidism","thyroid"],["cervix present","cervix"],
  ["family history of colorectal cancer","familyCrc"],
  ["family history of colon cancer","familyCrc"],
]);

const tobaccoPhrases = new Map([
  ["former smoker","former"],["ex-smoker","former"],["current smoker","current"],
  ["never smoker","never"],["never smoked","never"],
]);

function isoDate(value,today){
  const date=new Date(value+"T12:00:00");
  if(!Number.isFinite(date.getTime())||value>today)return false;
  const [y,m,d]=value.split("-").map(Number);
  return date.getFullYear()===y&&date.getMonth()+1===m&&date.getDate()===d;
}

// Quick entry accepts short, explicit facts. It does not interpret clinical prose.
export function parseQuickEntry(text,today){
  const fields={};
  const conflicts=new Set();
  let unmatched=0;
  let sexNeedsConfirmation=false;

  function assign(key,value){
    if(conflicts.has(key))return;
    if(key in fields&&fields[key]!==value){
      delete fields[key];
      conflicts.add(key);
      return;
    }
    fields[key]=value;
  }
  function recognizeDemographic(word){
    assign("sex",["woman","female","girl"].includes(word)?"female":"male");
    sexNeedsConfirmation=true;
  }

  for(const chunk of text.toLowerCase().replace(/[–—−]/g,"-").split(/[,;\n]+/)){
    const phrase=chunk.trim().replace(/\.$/,"").replace(/\s+/g," ");
    if(!phrase)continue;
    const age=phrase.match(/^(?:age\s*:?\s*)?(\d{1,4})(?:[ -]*(years?|yrs?|months?|mos?|y\/?o|mo)(?:[ -]*old)?)?(?:\s+(woman|man|female|male|girl|boy))?$/);
    const birth=phrase.match(/^(?:dob|date of birth|born)\s*:?\s*(\d{4}-\d{2}-\d{2})$/);
    const numeric=phrase.match(/^(bmi|pack[ -]?years?|quit|quit smoking)\s*:?\s*(\d+(?:\.\d)?)(?:\s+(pack[ -]?years?|years? ago))?$/);
    const packYears=phrase.match(/^(\d+(?:\.\d)?)\s*pack[ -]?years?$/);
    const measurement=phrase.match(/^(?:(height|weight)\s*:?\s*)?(\d+(?:\.\d)?)\s*(cm|in|kg|lbs?)$/);
    const gender=phrase.match(/^(?:(sex at birth|sex|assigned at birth)\s*:?\s*)?(woman|man|female|male|girl|boy)$/);
    if(age){
      const unit=age[2]?.startsWith("mo")?"months":"years";
      if(Number(age[1])>(unit==="months"?1560:130)){unmatched++;continue;}
      assign("age",String(Number(age[1])));
      assign("ageUnit",unit);
      if(age[3])recognizeDemographic(age[3]);
    }else if(birth){
      if(!isoDate(birth[1],today)){unmatched++;continue;}
      assign("dob",birth[1]);
    }else if(gender){
      recognizeDemographic(gender[2]);
    }else if(numeric){
      const [,type,value,suffix]=numeric;
      if(type==="bmi"&&!suffix&&Number(value)>=1&&Number(value)<=150)assign("bmi",value);
      else if(type.startsWith("pack")&&(!suffix||suffix.startsWith("pack")))assign("packYears",value);
      else if(type.startsWith("quit")&&suffix?.endsWith("ago"))assign("quitYears",value);
      else unmatched++;
    }else if(packYears){
      assign("packYears",packYears[1]);
    }else if(measurement){
      const [,label,value,unit]=measurement;
      const kind=["cm","in"].includes(unit)?"height":"weight";
      const factor={in:2.54,lb:0.45359237,lbs:0.45359237}[unit]??1;
      if(Number(value)<=0||(label&&label!==kind)){unmatched++;continue;}
      // Use cm and kg here. The form converts to the clinician's selected units.
      assign(kind,String(Number(value)*factor));
    }else if(tobaccoPhrases.has(phrase)){
      assign("smoking",tobaccoPhrases.get(phrase));
    }else{
      const condition=phrase.replace(/^(confirmed |has |history of |no |not )/,"");
      const key=conditionPhrases.get(condition);
      if(key){
        const answer=/^(no |not )/.test(phrase)?"no":"yes";
        assign(key,answer);
        if(key==="type2"&&answer==="yes")assign("diabetes","yes");
      }else unmatched++;
    }
  }
  if((fields.dob!==undefined&&fields.age!==undefined)||["dob","age","ageUnit"].some(key=>conflicts.has(key))){
    conflicts.add("age or date of birth");
    delete fields.age;
    delete fields.ageUnit;
    delete fields.dob;
  }
  if(fields.age===undefined)delete fields.ageUnit;
  if((fields.smoking&&fields.smoking!=="former")||conflicts.has("smoking")){
    if(fields.quitYears!==undefined){delete fields.quitYears;conflicts.add("quitYears");}
  }
  if(fields.smoking==="never"&&fields.packYears!==undefined){
    delete fields.packYears;
    conflicts.add("packYears");
  }
  if((fields.diabetes==="no"||conflicts.has("diabetes"))&&fields.type2==="yes"){
    delete fields.type2;
    delete fields.diabetes;
    conflicts.add("diabetes");
  }
  return {fields,unmatched,conflicts:[...conflicts],sexNeedsConfirmation:sexNeedsConfirmation&&!!fields.sex};
}

// Fill gaps only. Never combine an old note's age with a known date of birth,
// or import smoking and diabetes details that contradict the current chart.
export function noteAdditions(profile,fields){
  const additions={};
  for(const [key,value] of Object.entries(fields)){
    if(key==="ageUnit"||profile[key])continue;
    if((key==="age"||key==="dob")&&(profile.age||profile.dob))continue;
    if(key==="age")additions.ageUnit=fields.ageUnit;
    if(key==="type2"&&value==="yes"&&profile.diabetes==="no")continue;
    if(key==="diabetes"&&value==="no"&&profile.type2==="yes")continue;
    if(key==="smoking"&&((profile.quitYears&&value!=="former")||(profile.packYears&&value==="never")))continue;
    if(key==="packYears"&&profile.smoking==="never")continue;
    if(key==="quitYears"&&profile.smoking&&profile.smoking!=="former")continue;
    const factor={height:2.54,weight:0.45359237}[key];
    additions[key]=factor?String(Math.round(Number(value)/(profile.units==="us"?factor:1)*10)/10):value;
  }
  return additions;
}
