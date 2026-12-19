const money=n=>n==null?'':n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}).replaceAll('\u00a0',' ')
const variant=r=>r.variation.replace(' | ',', ')
const state=r=>r.issue?'Revisar':r.changed?r.state:r.state==='Sem preço informado'?'Sem preço':r.note.includes('Promoção')?'Promoção':r.note.includes('sai de linha')?'Fim de linha':r.state
function note(r,rows){
 if(r.issue){
  const g=Number(r.variation.split('Grade ').pop())
  const near=rows.filter(x=>x.code===r.code&&x.value&&Math.abs(Number(x.variation.split('Grade ').pop())-g)===1)
  if(near.length===2)return 'As grades vizinhas custam '+near.map(x=>money(x.value)).join(' e ')+'. Confirme o valor com o fornecedor.'
  return r.issue
 }
 if(r.changed)return 'Preço impresso: '+r.raw+'. '+r.note
 if(r.note)return r.note.replace(/^\* /,'')
 if(r.value==null)return r.state==='Sob consulta'?'Solicite uma cotação ao fornecedor.':'O fornecedor deixou o preço em branco ou indicou um traço.'
 return ''
}
const navy='172E4D',blue='2158BD',gray='51647C',amber='874800'
const fill=color=>({type:'pattern',pattern:'solid',fgColor:{argb:'FF'+color}})
const font=(c=navy,bold=false,size=10)=>({name:'Helvetica Neue',size,bold,color:{argb:'FF'+c}})
export async function excel(rows,source,version){
 const book=new ExcelJS.Workbook()
 book.creator='Preços'
 book.title='Tabela de preços'
 const review=rows.filter(r=>r.issue||r.note||r.changed||r.value==null)
 for(const extra of [false,true]){
  if(extra&&!review.length)continue
  const data=extra?review:rows
  const headers=extra?['Produto','Variação','Preço (R$)','Situação','O que conferir','Código','Pág. PDF']:['Produto','Variação','Preço (R$)','Situação','Código','Pág. PDF','Medidas (cm) ou configuração','Valor impresso','Leitura']
  const widths=extra?[28,42,19,22,57,15,14]:[28,44,19,22,15,14,33,32,14]
  const end=extra?'H':'J'
  const s=book.addWorksheet(extra?'Conferência':'Preços',{properties:{tabColor:{argb:extra?'FFE2A02B':'FF2158BD'}},views:[{showGridLines:false,state:'frozen',xSplit:2,ySplit:5,zoomScale:90}],pageSetup:{paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:5',margins:{left:.25,right:.25,top:.25,bottom:.25,header:.1,footer:.1}}})
  s.getColumn(1).width=2.83
  widths.forEach((w,i)=>s.getColumn(i+2).width=w)
  const put=(address,value,style=font())=>{const c=s.getCell(address);c.value=value;c.font=style;c.alignment={vertical:'middle',horizontal:'left'};return c}
  s.getRow(2).height=28;s.getRow(3).height=22;s.getRow(4).height=6
  put('B2',extra?'Alertas e condições especiais':'Tabela de preços',font(navy,true,14))
  put('B3',s.name,font(blue,true))
  put('C3',source.length>37?source.slice(0,33)+'…pdf':source,font(gray))
  put('E3',version,font(gray,true))
  if(rows[0].start){
   put('D3',new Date(rows[0].start.split('/').reverse().join('-')+'T00:00:00Z'),font(gray)).numFmt='"Desde "dd/mm/yyyy'
  }
  for(let j=2;j<=widths.length+1;j++)s.getRow(2).getCell(j).border={bottom:{style:'thin',color:{argb:'FFADC7E8'}}}
  s.getRow(5).height=24
  headers.forEach((h,i)=>{const c=s.getRow(5).getCell(i+2);c.value=h;c.fill=fill(navy);c.font=font('FFFFFF',true);c.alignment={horizontal:'center',vertical:'middle'}})
  data.forEach((r,i)=>{
   const line=s.getRow(6+i),reason=note(r,rows)
   const fields=[r.product,variant(r),r.value,state(r),...extra?[reason,r.code,r.pg]:[r.code,r.pg,r.size,r.raw.replace(/[–—]/g,'-'),r.method]]
   const wraps=Math.max(1,...fields.map((v,j)=>Math.ceil(String(v??'').length/(widths[j]*.84))))
   line.height=extra?Math.max(38,wraps*16+8):wraps===1?18:wraps*16+4
   fields.forEach((v,j)=>{
    const c=line.getCell(j+2)
    c.value=v
    c.alignment={vertical:'middle',horizontal:j===3||j===5&&!extra||j===6&&extra?'center':typeof v==='number'?'right':'left',wrapText:true,indent:j===3||typeof v==='number'&&j!==2?0:1}
    c.fill=fill(r.issue?'FFF0C0':i%2?'F0F5FC':'FFFFFF')
    c.font=font(r.issue?amber:j===3&&r.note?blue:j>2?gray:navy,!!r.issue||j===2||j===0)
    if(j===2)c.numFmt='"R$" #,##0.00'
    if(i&&r.code!==data[i-1].code)c.border={top:{style:'thin',color:{argb:'FFD0DFF0'}}}
   })
   if(!extra&&reason)line.getCell(5).note=reason
  })
  s.autoFilter='B5:'+end+(5+data.length)
  s.addConditionalFormatting({ref:'B6:'+end+(5+data.length),rules:[{type:'expression',formulae:['$E6="Revisar"'],style:{font:font(amber,true),fill:{type:'pattern',pattern:'solid',bgColor:{argb:'FFFFF0C0'}}}}]})
 }
 return new Blob([await book.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}

export function pdf(rows,source,version){
 const doc=new jspdf.jsPDF({unit:'pt',format:'a4',compress:true})
 doc.setProperties({title:'Tabela de preços | '+source})
 const ink=(c,size,b=false)=>doc.setTextColor('#'+c).setFont('helvetica',b?'bold':'normal').setFontSize(size)
 const text=(s,x,y,c=navy,size=10,b=false,align='left')=>ink(c,size,b).text(String(s),x,y,{align})
 const rect=(x,y,w,h,c)=>doc.setFillColor('#'+c).rect(x,y,w,h,'F')
 const line=y=>rect(34,y,527,.55,'D7E2EF')
 const alerts=rows.filter(r=>r.issue)
 const groups=new Map()
 for(const r of rows){if(!groups.has(r.code))groups.set(r.code,[]);groups.get(r.code).push(r)}
 let y=0
 function header(){
  if(y)doc.addPage()
  rect(34,30,19,4,blue)
  text('NOVO AMBIENTE',61,35,blue,9,true)
  text(version,561,35,gray,9,false,'right')
  text('Tabela de preços',34,70,navy,24,true)
  text(rows[0].start?'Vigência a partir de '+rows[0].start:'Preços unitários',561,68,gray,10,false,'right')
  text(source.slice(0,62),34,89,gray,10)
  text(rows.length+' variações',561,89,gray,10,false,'right')
  y=104
 }
 function ensure(h){if(y+h>784)header()}
 header()
 if(alerts.length){
  const a=alerts[0]
  rect(34,y,527,60,'FFF4D9');rect(34,y,3,60,'D28B18')
  text('Conferir com o fornecedor'+(alerts.length>1?' ('+alerts.length+' alertas)':''),46,y+15,amber,10,true)
  text([a.code,a.product,variant(a),money(a.value)].join('   /   '),46,y+31,amber,10,true)
  text(note(a,rows),46,y+47,amber,9)
  y+=72
 }
 for(const [code,set] of groups){
  const first=set[0]
  const details=set.filter(r=>r.note||r.changed||r.issue&&r!==alerts[0]).flatMap(r=>ink(gray,9).splitTextToSize(variant(r)+'. '+note(r,rows),505))
  const reserve=48+set.length*21+(details.length?details.length*12+12:0)+10
  ensure(reserve)
  rect(34,y,527,27,navy)
  text(first.product,44,y+18,'FFFFFF',12,true)
  if(first.size&&!first.variation.includes(first.size))text(first.size+' cm',310,y+18,'E2EEFF',9,false,'center')
  text(code+'    /    PDF p. '+first.pg,551,y+18,'E2EEFF',9,true,'right')
  y+=27
  rect(34,y,527,21,'E7EFFB')
  text('Variação',44,y+14,gray,9,true);text('Situação',352,y+14,gray,9,true)
  text('Preço unitário',551,y+14,gray,9,true,'right')
  y+=21
  set.forEach((r,i)=>{
   ensure(21)
   if(i%2||r.issue)rect(34,y,527,21,r.issue?'FFF0C0':'F4F7FC')
   text(variant(r),44,y+14,r.issue?amber:navy,10,!!r.issue)
   text(state(r),352,y+14,r.issue?amber:r.note?blue:gray,9,!!r.issue||!!r.note)
   text(r.value==null?'':money(r.value),551,y+14,r.issue?amber:navy,10,true,'right')
   y+=21
  })
  line(y)
  if(details.length){
   y+=6
   for(const t of details){ensure(12);text(t,44,y+9,gray,9);y+=12}
   y+=6
  }
  y+=10
 }
 for(let i=1;i<=doc.getNumberOfPages();i++){
  doc.setPage(i);line(798)
  text('Valores em reais, sem IPI. Campos sem preço permanecem em branco.',34,815,gray,9)
  text(i+' / '+doc.getNumberOfPages(),561,815,blue,9,true,'right')
 }
 return doc.output('blob')
}

