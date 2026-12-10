const {createLightTheme,createDarkTheme}=require('@fluentui/tokens');
const b={10:'#010D06',20:'#03170C',30:'#042313',40:'#00220F',50:'#003118',60:'#003C1D',70:'#004420',80:'#005127',90:'#1A6539',100:'#2F7A4C',110:'#448F5F',120:'#5AA473',130:'#76B98B',140:'#97CDA6',150:'#BCE0C5',160:'#E3F2E7'};
const L=createLightTheme(b),D=createDarkTheme(b);
for(const k of ['colorBrandForeground1','colorBrandForegroundLink','colorCompoundBrandForeground1','colorBrandStroke1','colorCompoundBrandStroke','colorCompoundBrandBackground'])D[k]=b[120];
for(const k of ['colorBrandForegroundLinkHover','colorCompoundBrandForeground1Hover','colorCompoundBrandStrokeHover','colorCompoundBrandBackgroundHover'])D[k]=b[130];
for(const k of ['colorBrandForegroundLinkPressed','colorCompoundBrandForeground1Pressed','colorCompoundBrandStrokePressed','colorCompoundBrandBackgroundPressed'])D[k]=b[140];
const css=t=>Object.entries(t).map(([k,v])=>`--${k}:${v}`).join(';');
const ver=require('@fluentui/tokens/package.json').version;
require('fs').writeFileSync(__dirname+'/tokens.html',`<style id="fluent2-tokens">
/* Tokens oficiais Fluent 2, gerados com @fluentui/tokens ${ver}: createLightTheme/createDarkTheme(marcaHEINEKEN), brand80 = #005127.
   Tema escuro: textos/contornos de marca em brand120-140 para contraste AA sobre colorNeutralBackground1 (#292929). Não editar à mão: gerar de novo. */
:root{${css(L)}}
:root.escuro{${css(D)}}
</style>
`);
