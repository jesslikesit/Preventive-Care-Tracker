import { ageInMonths, patientBMI } from "./visit.js";

const cdc = "https://www.cdc.gov/vaccines/hcp/imz-schedules/";
const aap = "https://www.aap.org/en/practice-management/bright-futures/bright-futures-materials-and-tools/bright-futures-periodicity-schedule/";
const ada = "https://professional.diabetes.org/standards-of-care";
const ata = "https://pmc.ncbi.nlm.nih.gov/articles/PMC4267409/";
const kdigo = "https://kdigo.org/guidelines/ckd-evaluation-and-management/";
const uspstf = "https://www.uspreventiveservicestaskforce.org/uspstf/recommendation/";
const source = (name, year, url) => ({name, year, url});
const taskForce = (year, slug) => source("USPSTF", year, uspstf + slug);
const advisory = path => source("CDC/ACIP", null, cdc + path);
const bright = source("AAP Bright Futures", null, aap);
const diabetes = source("ADA Standards of Care", null, ada);
const thyroid = source("American Thyroid Association", 2014, ata);
const kidney = source("KDIGO", 2024, kdigo);
const years=(label,n)=>({label,years:n});
const months=(label,n,event)=>({label,months:n,event});
const adult=p=>p.y>=18;
const band=(min,max)=>p=>p.y>=min&&p.y<=max;
const from=min=>p=>p.y>=min;
const matches=(name,value)=>p=>p[name]===value;

function screening(id,title,range,description,guideline,when,extras={}) {
  return {id,title,category:"Screenings",range,description,guideline,when,...extras};
}
function vaccine(id,title,range,description,when,extras={}) {
  return {id,title,category:"Vaccines",range,description,when,requiresPlan:true,
    guideline:advisory("child-adolescent-age.html"),...extras};
}
function adultVaccine(id,title,range,description,when,extras={}) {
  return vaccine(id,title,range,description,when,{guideline:advisory("adult-age.html"),...extras});
}
function lab(id,title,range,description,guideline,when,extras={}) {
  return {id,title,category:"Labs",range,description,guideline,when,requiresPlan:true,...extras};
}

export const references = [
  screening("crc","Colorectal cancer screening","Ages 45–75 · average risk",
    "Choose the method when using a repeat interval. Personal or family history, prior polyps, or abnormal findings may change the plan.",
    taskForce(2021,"colorectal-cancer-screening"), p=>p.y>=45&&p.y<=85,
    { tags:"FIT stool colonoscopy colon cancer", preferred:true,
      discussion:p=>p.y>=76||p.familyCrc==="yes",
      intervals:[years("Colonoscopy · 10 years",10),years("FIT or high-sensitivity gFOBT · 1 year",1),
        years("Stool DNA-FIT · 1 year",1),years("Stool DNA-FIT · 2 years",2),years("Stool DNA-FIT · 3 years",3),
        years("CT colonography · 5 years",5),years("Flexible sigmoidoscopy alone · 5 years",5)] }),
  screening("breast","Breast cancer screening","Ages 40–74 · average risk",
    "Biennial mammography in the population covered by the recommendation. Review personal risk and prior findings before applying the interval.",
    taskForce(2024,"breast-cancer-screening"),p=>band(40,74)(p)&&p.sex==="female",
    {tags:"mammogram mammography",preferred:true,intervals:[years("Screening mammography · 2 years",2)]}),
  screening("cervical","Cervical cancer screening","Ages 21–65 · confirm eligibility",
    "Confirm cervix status, previous results, and whether a high-risk or surveillance schedule applies. See the current guideline for age-appropriate testing options.",
    taskForce(2018,"cervical-cancer-screening"),p=>band(21,65)(p)&&p.cervix==="yes",
    {tags:"Pap HPV cotesting",requiresPlan:true}),
  screening("lung","Lung cancer screening","Ages 50–80 · smoking history",
    "Annual low-dose CT for eligible adults with at least 20 pack-years who currently smoke or quit within 15 years. Confirm fitness and willingness for curative treatment.",
    taskForce(2021,"lung-cancer-screening"),p=>band(50,80)(p)&&Number(p.packYears)>=20&&
      (p.smoking==="current"||(p.smoking==="former"&&p.quitYears!==""&&Number(p.quitYears)<15)),
    {tags:"LDCT tobacco low dose CT",requiresPlan:true,intervals:[years("Low-dose CT · 1 year",1)]}),
  screening("bp","Blood pressure screening","Adults",
    "Confirm an elevated office measurement outside the clinical setting before starting treatment. Screening intervals depend on age, risk, and prior readings.",
    taskForce(2021,"hypertension-in-adults-screening"),adult,{preferred:true,tags:"hypertension BP"}),
  screening("aaa","Abdominal aortic aneurysm","Men 65–75 who ever smoked",
    "One-time abdominal ultrasound for this group. Other groups have different guidance.",
    taskForce(2019,"abdominal-aortic-aneurysm-screening"),p=>p.sex==="male"&&band(65,75)(p)&&["current","former"].includes(p.smoking),
    {once:true,tags:"AAA ultrasound"}),
  screening("bone","Osteoporosis screening","Women 65+ · younger postmenopausal women at increased risk",
    "Use fracture risk assessment when indicated. Review prior results and risk before setting a repeat date.",
    taskForce(2025,"osteoporosis-screening"),p=>p.sex==="female"&&p.y>=65,{tags:"DEXA DXA bone density",requiresPlan:true}),
  screening("mood","Depression screening","Adults",
    "Screening and follow-up require an appropriate pathway for diagnosis and treatment. Adolescents and adults have separate source guidance.",
    taskForce(2023,"screening-depression-suicide-risk-adults"),adult,{tags:"PHQ-2 PHQ-9 mental health"}),
  screening("mood-child","Adolescent depression screening","Ages 12–18",
    "Use an age-appropriate tool with a pathway for follow-up, such as the PHQ-A where appropriate.",
    taskForce(2022,"screening-depression-suicide-risk-children-adolescents"),band(12,17),{tags:"PHQ-A mental health"}),
  screening("anxiety","Anxiety screening","Adults through 64",
    "Use a validated screening tool and follow up positive screens with assessment. The repeat interval depends on clinical context.",
    taskForce(2023,"anxiety-adults-screening"),band(19,64),{tags:"GAD-7 mental health"}),
  screening("alcohol","Unhealthy alcohol use","Adults",
    "A brief validated screen such as AUDIT-C can guide assessment and counseling.",
    taskForce(2018,"unhealthy-alcohol-use-in-adolescents-and-adults-screening-and-behavioral-counseling-interventions"),adult),
  screening("development","Developmental screening","9, 18, and 30 months",
    "Use a standardized developmental tool, such as ASQ-3 or SWYC, at the recommended visits. Continue developmental surveillance at other visits.",
    bright,p=>[9,18,30].includes(p.m),{tags:"well child milestone development",requiresPlan:true,preferred:true}),
  screening("autism","Autism screening","18 and 24 months",
    "Use an age-appropriate standardized tool, such as M-CHAT-R/F where appropriate. Follow up concerns regardless of the routine schedule.",
    bright,p=>[18,24].includes(p.m),{tags:"MCHAT development",requiresPlan:true}),
  screening("vision","Vision screening","Ages 3–5",
    "Screen at least once to detect amblyopia or its risk factors. Follow the pediatric periodicity schedule for ongoing care.",
    taskForce(2017,"vision-in-children-ages-6-months-to-5-years-screening"),band(3,5),{once:true,tags:"amblyopia eye"}),
  screening("hcv","Hepatitis C screening","Ages 18–79",
    "One-time screening for most adults. Ongoing exposure risk can change the plan. Use reflex confirmatory RNA testing after a reactive antibody screen.",
    taskForce(2020,"hepatitis-c-screening"),band(18,79),{once:true,tags:"HCV antibody RNA"}),
  screening("hiv","HIV screening","Ages 15–65 · outside this range when risk warrants",
    "Confirm prior screening, ongoing exposure risk, and pregnancy-related indications.",
    taskForce(2019,"human-immunodeficiency-virus-hiv-infection-screening"),p=>band(15,65)(p)||p.pregnant==="yes",
    {tags:"HIV antigen antibody",requiresPlan:true}),
  screening("diabetes-screen","Prediabetes and diabetes screening","Ages 35–70 · overweight or obesity",
    "For adults without known diabetes. After a normal result, a three-year interval may be reasonable. Test options include A1c, fasting plasma glucose, and oral glucose tolerance testing.",
    taskForce(2021,"prediabetes-and-type-2-diabetes-screening"),p=>band(35,70)(p)&&p.bmi>=25&&p.diabetes==="no",
    {tags:"A1c glucose metabolic",intervals:[years("Normal screening result · 3 years",3)]}),

  screening("tobacco","Tobacco use assessment","Adults",
    "Ask about tobacco use and offer appropriate cessation support. Assess pregnancy and patient preferences when deciding which interventions apply.",
    taskForce(2021,"tobacco-use-in-adults-and-pregnant-women-counseling-and-interventions"),adult,
    {tags:"smoking cessation",requiresPlan:true}),
  screening("ipvs","Intimate partner violence screening","Women of reproductive age",
    "Use a validated tool in a setting where the patient can answer privately. Arrange an appropriate follow-up pathway for positive screens.",
    taskForce(2025,"intimate-partner-violence-and-caregiver-abuse-of-older-or-vulnerable-adults-screening"),
    p=>p.sex==="female"&&band(18,49)(p),{tags:"IPV HITS HARK",requiresPlan:true}),
  screening("tb","Latent tuberculosis infection","Adults at increased risk",
    "Verify exposure and risk history. Select a test and follow-up pathway based on clinical context.",
    taskForce(2023,"latent-tuberculosis-infection-screening"),p=>adult(p)&&p.tbRisk==="yes",
    {tags:"IGRA QuantiFERON PPD LTBI",requiresPlan:true}),
  screening("hepb-screen","Hepatitis B screening","Adults · pregnancy and risk influence follow-up",
    "Review prior testing, vaccination, exposure, and pregnancy. See CDC guidance for initial and repeat testing.",
    source("CDC",2023,"https://www.cdc.gov/mmwr/volumes/72/rr/rr7201a1.htm"),adult,
    {tags:"HBV HBsAg surface antigen hepatitis triple panel",requiresPlan:true}),

  vaccine("hepb","Hepatitis B · pediatric","Infancy · catch-up as indicated","Check dose dates, products, and perinatal exposure. Use the child schedule and catch-up table for minimum intervals.",p=>p.y<19),
  vaccine("rota","Rotavirus","Infancy · age limits apply","Review exact age and vaccine product. The series has maximum ages for starting and finishing.",p=>p.m<=8),
  vaccine("dtap","DTaP","Infancy through early childhood","Review series and boosters using documented valid doses. See catch-up guidance for delayed doses.",p=>p.y<7),
  vaccine("hib","Hib","Infancy and early childhood","Series depends on product, age, and prior doses. Special indications apply for some older children.",p=>p.y<5),
  vaccine("pcv-child","Pneumococcal · pediatric","Infancy and risk-based catch-up","Confirm product, dose history, age, and medical risk in the schedule notes.",p=>p.y<5||p.y<19&&p.immunocompromised==="yes"),
  vaccine("ipv","Polio (IPV)","Infancy through school entry","Check age at the final dose and intervals with the catch-up table.",p=>p.y<19),
  vaccine("mmr","MMR","First dose at 12–15 months · routine booster at 4–6 years","Confirm vaccination history and contraindications. Review live-vaccine precautions for pregnancy and immunocompromise.",p=>p.m>=12&&p.y<19,{preferred:true}),
  vaccine("var","Varicella","First dose at 12–15 months · routine booster at 4–6 years","Assess evidence of immunity and live-vaccine precautions. Check catch-up intervals by age.",p=>p.m>=12&&p.y<19),
  vaccine("hepa","Hepatitis A · pediatric","From 12 months","Review prior doses and the minimum interval in the CDC schedule.",p=>p.m>=12&&p.y<19),
  vaccine("teen-tdap","Tdap · adolescent","Routine at 11–12 years","Check the prior series and apply catch-up guidance if needed.",band(11,18)),
  vaccine("menacwy","Meningococcal ACWY","Routine at 11–12 years and booster at 16","Review prior doses and risk-based or catch-up indications.",band(11,18)),
  vaccine("menb","Meningococcal B","Adolescents and young adults · shared decision or risk-based","Confirm the indication and product-specific schedules.",band(16,23),{discussion:()=>true}),
  adultVaccine("flu","Influenza","Each season from age 6 months","Verify this season's guidance, product, and prior vaccination. Some children require two doses in a season.",p=>p.m>=6,{preferred:true,tags:"flu"}),
  adultVaccine("covid","COVID-19","Check current season guidance","Use the current CDC schedule and clinical considerations for age, product, risk, and prior doses.",null,{tags:"coronavirus"}),
  adultVaccine("tdap","Td / Tdap","Adult boosters · pregnancy-specific guidance","Check the primary series and most recent dose. A routine adult booster after a completed primary series is distinct from wound management, catch-up, and each pregnancy.",adult,{tags:"tetanus pertussis",
    scenarios:p=>p.pregnant==="no" ? [years("Routine adult booster · 10 years",10)] : []}),
  adultVaccine("pcv","Pneumococcal · adult","Age and risk-based","Check current recommendations, vaccine product, and prior doses. Immunocompromise and chronic conditions can affect eligibility and dosing.",p=>p.y>=50||p.y>=19&&["diabetes","kidney","immunocompromised"].some(k=>p[k]==="yes"),{tags:"PCV PPSV23"}),
  adultVaccine("hpv","HPV","Routine at 11–12 · catch-up through 26","May start at age 9. Series depends on age at initiation and immune status. For ages 27–45, use shared decision-making where appropriate.",band(9,45),{discussion:p=>p.y>=27,tags:"gardasil"}),
  adultVaccine("shingles","Recombinant zoster","Adults 50+ · selected immunocompromised adults 19+","Review the two-dose schedule and timing based on immune status and prior doses.",p=>p.y>=50||p.y>=19&&p.immunocompromised==="yes",{tags:"shingrix shingles"}),
  adultVaccine("hepb-adult","Hepatitis B · adult","Ages 19–59 · risk or preference at older ages","Determine prior vaccination and choose the product-specific series. Check special guidance for dialysis and other indications.",from(19),{discussion:p=>p.y>=60&&p.hepBRisk==="no"}),
  adultVaccine("rsv","RSV · adult and maternal","Age, risk, or pregnancy dependent","Review current seasonal guidance, previous vaccination, and the product approved for the indication.",p=>p.y>=75||p.y>=50&&p.rsvRisk==="yes"||p.pregnant==="yes"),

  lab("tsh","TSH","Thyroid disease · levothyroxine","Use the reason for testing. Stable treated primary hypothyroidism and a recent dose change have different timing. Pregnancy and central hypothyroidism require separate management.",
    thyroid,matches("thyroid","yes"),{preferred:true,tags:"hypothyroid levothyroxine thyroid stimulating hormone",
      intervals:[{label:"After levothyroxine dose change · 4 weeks (start of 4–6 week window)",days:28,event:"Dose change"},
        {label:"After levothyroxine dose change · 6 weeks (end of 4–6 week window)",days:42,event:"Dose change"},
        years("Stable on replacement · 1 year",1)]}),
  lab("a1c","Hemoglobin A1c","Diabetes follow-up","Review glycemic goals, recent treatment changes, and conditions that affect A1c interpretation.",
    diabetes,matches("diabetes","yes"),{preferred:true,tags:"glucose HbA1c diabetes metformin",
      intervals:[months("Stable and meeting goals · 6 months",6),months("Treatment changed or goals unmet · 3 months",3)]}),
  lab("uacr","Urine albumin-to-creatinine ratio","Diabetes · kidney disease","Use diagnosis, diabetes type and duration, and CKD stage when setting the interval.",diabetes,
    p=>p.type2==="yes",{tags:"microalbumin kidney diabetes UACR",intervals:[years("Type 2 diabetes · annual screening",1)]}),
  lab("egfr","Creatinine / eGFR","Kidney function","Review prior results and CKD stage. Consider medication initiation or dose changes and other clinical changes.",
    kidney,p=>p.kidney==="yes"||p.ace==="yes",{tags:"kidney function ACE inhibitor ARB lisinopril metformin creatinine"}),
  lab("potassium","Potassium","ACE inhibitor, ARB, diuretic, and kidney monitoring",
    "Review baseline potassium and kidney function. Tailor repeat testing to medication, dose change, kidney function, and prior results.",kidney,
    p=>p.ace==="yes"||p.diuretic==="yes",{tags:"lisinopril losartan spironolactone diuretic HCTZ BMP CMP electrolyte"}),
  lab("sodium","Sodium","Electrolyte and diuretic monitoring","Choose timing based on the treatment change, symptoms, and previous sodium level.",kidney,
    matches("diuretic","yes"),{tags:"diuretic HCTZ thiazide BMP CMP electrolyte"}),
  lab("lipid","Lipid panel","Cardiovascular risk and statin monitoring",
    "Repeat after a statin start or dose adjustment using a time within the recommended window. Stable monitoring depends on the treatment plan. Fasting may be appropriate for some indications.",
    source("ACC/AHA",2018,"https://www.ahajournals.org/doi/10.1161/CIR.0000000000000625"),matches("statin","yes"),
    {tags:"cholesterol LDL triglycerides atorvastatin rosuvastatin",preferred:true,
      intervals:[{label:"After statin change · 4 weeks (start of 4–12 week window)",days:28,event:"Medication start or change"},
        {label:"After statin change · 12 weeks (end of 4–12 week window)",days:84,event:"Medication start or change"}]}),
  lab("b12","Vitamin B12","Metformin or suspected deficiency","Consider periodic assessment with long-term metformin, particularly with anemia or neuropathy. Individualize timing.",
    diabetes,matches("metformin","yes"),{tags:"metformin anemia neuropathy"}),
  lab("cbc","Complete blood count","Anemia and blood cell counts","Review the indication and prior results. Individualize timing.",source("MedlinePlus",null,"https://medlineplus.gov/lab-tests/complete-blood-count-cbc/"),null,{tags:"CBC hemoglobin platelets"}),
  lab("cmp","Comprehensive metabolic panel","Electrolytes, kidney and liver function","Review which measurements and timing are relevant to the clinical question.",source("MedlinePlus",null,"https://medlineplus.gov/lab-tests/comprehensive-metabolic-panel-cmp/"),null,{tags:"CMP BMP sodium glucose kidney liver"}),
  lab("ferritin","Ferritin","Iron stores","Interpret alongside the clinical context, other iron studies, and inflammation. Individualize timing.",source("MedlinePlus",null,"https://medlineplus.gov/lab-tests/ferritin-blood-test/"),null,{tags:"iron anemia"}),
  lab("inr","Prothrombin time / INR","Warfarin or coagulation assessment",
    "Frequency depends on anticoagulation stability, changes to treatment, and the clinical situation.",
    source("MedlinePlus",null,"https://medlineplus.gov/lab-tests/prothrombin-time-test-and-inr-ptinr/"),matches("warfarin","yes"),
    {tags:"PT coumadin anticoagulation"}),
  lab("alt","Liver enzymes","Liver disease or medication-specific monitoring",
    "Confirm the reason for testing, baseline values, and medication-specific guidance. Individualize timing.",
    source("MedlinePlus",null,"https://medlineplus.gov/lab-tests/liver-function-tests/"),null,{tags:"AST ALT hepatic panel statin transaminases"}),
  lab("vitd","25-hydroxyvitamin D","Indication-based assessment",
    "Review the reason for testing before repeating a level. The USPSTF identifies insufficient evidence for routine screening in asymptomatic adults.",
    taskForce(2021,"vitamin-d-deficiency-screening"),null,{tags:"25 OH vitamin D deficiency"}),
  lab("psa","Prostate-specific antigen","Screening conversation or surveillance",
    "Screening depends on age, risk, and preferences. Apply a separate plan to evaluation or post-treatment surveillance.",
    taskForce(2018,"prostate-cancer-screening"),p=>p.sex==="male"&&band(55,69)(p),{tags:"PSA prostate",discussion:()=>true}),
  lab("urinalysis","Urinalysis","Urinary evaluation",
    "Order and repeat based on indication. Symptoms, pregnancy, and prior findings can change the testing pathway.",
    source("MedlinePlus",null,"https://medlineplus.gov/lab-tests/urinalysis/"),null,{tags:"UA urine"}),
  lab("iron","Iron studies","Anemia or iron status",
    "Interpret with ferritin, blood counts, and the clinical context. Individualize repeat timing.",
    source("MedlinePlus",null,"https://medlineplus.gov/lab-tests/iron-tests/"),null,{tags:"TIBC transferrin ferritin iron saturation"}),
  lab("magnesium","Magnesium","Electrolyte assessment",
    "Consider renal function, medications, and previous results. Individualize follow-up.",
    source("MedlinePlus",null,"https://medlineplus.gov/lab-tests/magnesium-blood-test/"),null,{tags:"Mg electrolyte diuretic"}),
  lab("t4","Free T4","Thyroid assessment",
    "Use the indication and diagnosis to guide follow-up. Monitoring stable primary hypothyroidism and evaluating central or pregnancy-related disease can differ.",
    thyroid,null,{tags:"FT4 thyroid TSH"}),

];

export const vaccineLinks = [
  ["Child and adolescent schedule", cdc+"child-adolescent-age.html"],
  ["Adult schedule", cdc+"adult-age.html"],
  ["Catch-up schedule", cdc+"catch-up.html"],
  ["Contraindications and precautions", cdc+"appendix.html"],
];

export function patientSuggestions(profile,today){
  const m=ageInMonths(profile,today);
  if(m===null || m<0) return [];
  const patient={ ...profile, m, y:Math.floor(m/12), bmi:patientBMI(profile) };
  return references.filter(item=>item.when?.(patient)).map(item=>({
    ...item,
    discuss: item.discussion?.(patient) || false,
    intervals: item.scenarios?.(patient) ?? (["tsh","cervical"].includes(item.id)&&
      (profile.pregnant==="yes"||profile.immunocompromised==="yes") ? [] : item.intervals),
    why: item.range,
  }));
}

export function nextQuestion(profile,today){
  const age=ageInMonths(profile,today);
  if(age===null) return null;
  const y=Math.floor(age/12);
  if(y>=21&&y<=65&&profile.sex==="female"&&!profile.cervix)
    return {key:"cervix",label:"Does the patient have a cervix?",why:"This can change cervical screening guidance."};
  if(y>=50&&y<=80&&!profile.smoking)
    return {key:"smoking",label:"What is their smoking history?",why:"This can change eligibility for lung screening.",
      options:[["never","Never"],["current","Current"],["former","Former"]]};
  if(y>=35&&y<=70&&patientBMI(profile)>=25&&!profile.diabetes)
    return {key:"diabetes",label:"Do they have diagnosed diabetes?",why:"This determines whether to show screening or monitoring."};
  return null;
}
