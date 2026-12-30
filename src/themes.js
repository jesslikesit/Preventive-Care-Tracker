
// Original swatches plus separate foreground colors for text and controls.
export const themes = [
  {name:"Sage & Rose", colors:["C3DAC3","E5CEDC","A4BEF3","F3EAF4","553E4E"],
    accent:"475F52", base:"FAF8F5", deep:"192322", highlight:"BED8C7"},
  {name:"Vanilla Latte", colors:["9F7E69","D2BBA0","F2EFC7","F7FFE0","FFEEE2"],
    accent:"704732", base:"FFFBF4", deep:"2A211B", highlight:"EBC198"},
  {name:"Strawberry Matcha", colors:["9EBC9E","FFCFD2","FFAFC5","553E4E","E0479E"],
    accent:"872453", base:"FFFAFB", deep:"271C26", highlight:"FFAFC5"},
  {name:"Espresso Gold", colors:["242331","533E2D","A27035","B88B4A","DDCA7D"],
    accent:"65431F", base:"FBF8EE", deep:"242331", highlight:"DDCA7D"},
  {name:"Dusty Twilight", colors:["553D36","684A52","857885","87A0B2","A4BEF3"],
    accent:"57414F", base:"F6F7FC", deep:"1B2132", highlight:"A4BEF3"},
  {name:"Rose Quartz", colors:["8F9491","BCA3AC","E5CEDC","F3EAF4","EADDE1"],
    accent:"704556", base:"FBF6F9", deep:"2B2028", highlight:"E5CEDC"},
  {name:"Sage & Eucalyptus", colors:["6B6054","929487","A1B0AB","C3DAC3","D5ECD4"],
    accent:"365647", base:"F6FAF4", deep:"17261E", highlight:"C3DAC3"}
];

export function themeStyle(theme,dark){
  const [first,second,third,fourth,fifth]=theme.colors.map(hex=>"#"+hex);
  const isDefault=theme===themes[0];
  const tint=(color,percent)=>"color-mix(in srgb,"+color+" "+percent+"%,var(--paper))";
  return {
    "--bg":"#"+(dark?theme.deep:theme.base),
    "--paper":dark?"color-mix(in srgb,var(--bg) 94%,white)":"#fff",
    "--accent":"#"+(dark?theme.highlight:theme.accent),
    "--heading":dark?"#FAF8F5":isDefault?fifth:theme.name==="Espresso Gold"?second:theme.name==="Dusty Twilight"?first:"#412F39",
    "--wash":dark?tint("var(--accent)",12):isDefault?fourth:tint(fifth,44),
    "--line":tint("var(--accent)",dark?22:17),
    "--muted":tint("var(--ink)",75),
    "--vaccines":isDefault||theme.name==="Strawberry Matcha"?first:tint(first,40),
    "--screenings":isDefault?second:tint(second,52),
    "--labs":isDefault?third:tint(third,65),
    "--primary":isDefault&&!dark?"#526B60":"var(--accent)"
  };
}
