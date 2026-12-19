// Adaptador de tabelas brasileiras por grade e por acabamento.
const money=s=>Number(s.replace(/[^\d,]/g,'').replace(',','.'))
const sku=/^[A-Z]{2,8}-\d{1,6}$/
const price=/^(?:R\$\s*)?\d[\d.]*(?:,\d\d)?$/
const date=/\d{2}\/\d{2}\/\d{4}/
const grades=['Grade 1','Grade 2','Grade 3','Grade 4','Couro']
export function extract(pages){
 const rows=[], names=new Map(), warnings=[]
 const start=pages.flatMap(p=>p.tokens).find(t=>/vigência a partir/i.test(t))?.match(date)?.[0]||''
 let pg,method
 function add(code,product,variation,size,raw,note='',original=raw){
  if(!product||!variation||!raw)throw Error('Linha incompleta na página '+pg+'. Confira o formato do fornecedor.')
  const value=price.test(raw)?money(raw):null
  rows.push({product,variation,value,code,size,pg,method,raw:original,start,note,issue:'',state:value!==null?'Extraído':/consulta/i.test(raw)?'Sob consulta':'Sem preço informado'})
 }
 for(const [k,page] of pages.entries()){
  pg=k+1;method=page.ocr?'OCR':'Texto'
  const t=page.tokens, n=rows.length
  if(page.ocr){
   let last
   for(const line of t){
    const m=line.match(/^([A-Z]+-\d+)\s+(.+?)\s+(\d+\s*[x×]\s*\d+\s*[x×]\s*\d+)\s+(.+)/i)
    if(m){
     const [,code,prod,size,tail]=m
     const cleaned=tail.replace(/[–—]/g,' ').trim()
     const vals=cleaned.split(/\s+/)
     if(vals.length===grades.length && vals.every(v=>price.test(v)||v==='-')){
      vals.forEach((v,i)=>add(code,prod,grades[i],size,v));last=null
     }else{
      last={code,prod,size}
      const pair=cleaned.match(/^(.+?)\s+([\d.]+,\d\d)$/)
      if(pair)add(code,prod,pair[1],size,pair[2])
      else warnings.push('Conferir '+code+' na imagem.')
     }
    }else if(last){
     const pair=line.match(/^(.+?)\s+([\d.]+,\d\d)$/)
     if(pair)add(last.code,last.prod,pair[1],last.size,pair[2])
    }
   }
  }else if(t.includes('Grade 1')&&t.includes('Código')){
   const headers=t.slice(t.indexOf('Grade 1'),t.indexOf('Couro')+1)
   for(let i=0;i<t.length;i++){
    if(!sku.test(t[i]))continue
    const code=t[i],family=code.split('-')[0]
    const j=t.findIndex((x,b)=>b>i&&b<=i+5&&/^\d+\s*×/.test(x))
    if(j<0||!headers.length)throw Error('Grade sem medidas ou cabeçalho na página '+pg)
    if(j>i+2)names.set(family,t[i+1])
    headers.forEach((h,b)=>add(code,names.get(family),t[j-1]+' | '+h,t[j],t[j+1+b]))
   }
  }else{
   let prod,code,size
   for(let i=0;i<t.length;i++){
    const s=t[i]
    if(/^Correções/i.test(s))break
    if(/^(Mesa|Cadeira|Banqueta|Aparador|Banco|Armário|Estante|Escrivaninha|Cama)\s/.test(s)){prod=s;code=null}
    const h=s.match(/^([A-Z]+-\d+)\s*·\s*(.+)$/)
    if(h){[,code,size]=h;continue}
    if(!code||!s.includes('. .'))continue
    const label=s.split(/\s+\.\s+\./)[0].replace('*','')
    const prices=[...(s.match(/R\$\s*[\d.,]+/g)||[])]
    while(/^R\$|^sob consulta/i.test(t[i+1]||''))prices.push(t[++i])
    if(!prices.length)throw Error('Preço ausente para '+code)
    const promo=prices.length>1?t.find(x=>/Promoção válida/i.test(x)):''
    add(code,prod,size+' | '+label,size,prices.at(-1),promo||'',prices.join(' / '))
   }
  }
  if(rows.length===n&&!t.some(s=>/Condições gerais/i.test(s)))warnings.push('Página '+pg+' sem produtos reconhecidos.')
 }
 // Precedência das erratas do fornecedor. O valor da linha continua em raw.
 for(const [i,p] of pages.entries())for(const s of p.tokens){
  const code=s.match(/\(([A-Z]+-\d+)\)/)?.[1]
  if(!code)continue
  const normalized=s.toLowerCase()
  const candidates=rows.filter(r=>r.code===code&&normalized.includes(r.variation.split(' | ').at(-1).toLowerCase()))
  if(candidates.length!==1){warnings.push('Conferir nota de '+code);continue}
  const r=candidates[0]
  if(/errado/i.test(s)&&s.includes('R$')){
   r.value=money(s.match(/R\$\s*[\d.,]+/)[0]);r.state='Errata aplicada'
  }
  r.note=[r.note,'Pág. '+(i+1)+' '+s.replace(/^•\s*/,'')].filter(Boolean).join(' ')
 }
 audit(rows)
 if(!rows.length)throw Error('Não reconheci o formato desta tabela. Tente o PDF de exemplo.')
 return {rows,warnings,start}
}
export function audit(rows){
 const keys=new Set()
 for(const r of rows){
  const key=r.code+'|'+r.variation
  if(keys.has(key))r.issue='Variação duplicada'
  keys.add(key)
  if(r.value===null&&!/consulta|^[-–—]$/i.test(r.raw))r.issue='Preço ilegível'
  if(r.value!==null&&!(r.value>0))r.issue='Valor inválido'
  const g=r.variation.match(/Grade (\d+)$/)
  if(!g||!r.value)continue
  const adjacent=rows.filter(x=>x.code===r.code&&x.value&&[+g[1]-1,+g[1]+1].some(z=>x.variation.endsWith('Grade '+z)))
  if(adjacent.length===2&&(adjacent.every(x=>r.value<x.value*.7)||adjacent.every(x=>r.value>x.value*1.5)))r.issue='Preço fora do padrão das grades vizinhas. Confirmar com o fornecedor.'
 }
}
export function csv(rows){
 const header=['Produto','Variação','Preço (R$)','Código','Medidas ou configuração','Situação','Observação','Página','Valor impresso','Vigência inicial','Leitura']
 const data=rows.map(r=>[r.product,r.variation,r.value===null?'':r.value.toFixed(2).replace('.',','),r.code,r.size,r.issue?'Revisar':r.state,[r.issue,r.note].filter(Boolean).join(' '),r.pg,r.raw,r.start,r.method])
 const field=x=>{let s=String(x);if(/^\s*[=+@-]./.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
 return '\uFEFF'+[header,...data].map(row=>row.map(field).join(';')).join('\r\n')+'\r\n'
}
