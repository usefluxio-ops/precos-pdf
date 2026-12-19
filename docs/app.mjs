import {read} from './read.mjs'
import {csv} from './parser.mjs'
const $=s=>document.querySelector(s),main=$('main'),pick=$('#pick')
const icon=n=>'<i data-lucide="'+n+'"></i>'
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fmt=n=>n==null?'':n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
function draw(html){main.innerHTML=html;lucide.createIcons()}
function theme(dark){
 document.body.classList.toggle('dark',dark)
 $('#theme').innerHTML=icon(dark?'sun':'moon');lucide.createIcons()
}
theme(localStorage.tema==='dark')
$('#theme').onclick=()=>{localStorage.tema=document.body.classList.contains('dark')?'light':'dark';theme(localStorage.tema==='dark')}
$('#help').onclick=()=>$('#guide').showModal()
let url
function home(msg=''){
 if(url)URL.revokeObjectURL(url)
 pick.value=''
 draw(`<section><h1>Do PDF à planilha</h1><p>Envie a tabela do fornecedor. Confira as exceções e baixe os preços organizados.</p>
 ${msg?'<aside role="alert">'+escape(msg)+'</aside>':''}
 <div id="drop"><div class="papers"><b>PDF</b><b>CSV</b></div>
 <h2>Arraste o PDF para cá</h2><button class="primary" id="upload">${icon('upload')}Selecionar PDF</button>
 <small>Até 10 MB • 30 páginas</small></div>
 <button id="demo">Experimentar com o PDF de exemplo ${icon('arrow-right')}</button>
 <div class="steps">${[['Envie a tabela','Use o PDF original.'],['Confira os alertas','Veja só as exceções.'],['Baixe a planilha','Abra o CSV no Excel.']].map(([t,s],i)=>'<div><em>'+(i+1)+'</em><strong>'+t+'</strong><small>'+s+'</small></div>').join('')}</div>
 </section>`)
 $('#upload').onclick=()=>pick.click()
 $('#demo').onclick=()=>run()
 const drop=$('#drop')
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
 drop.ondragleave=()=>drop.classList.remove('over')
 drop.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files.length)run(e.dataTransfer.files[0])}
}
pick.onchange=()=>{if(pick.files.length)run(pick.files[0])}
async function run(file){
 const started=performance.now()
 try{
 if(file&&(!/\.pdf$/i.test(file.name)||file.size>10000000))throw Error('Selecione um PDF de até 10 MB.')
 draw('<section class="loading">'+icon('loader-circle')+'<h2>Preparando a planilha</h2><p id="status">Abrindo PDF</p></section>')
 const blob=file||await (await fetch('./exemplo.pdf')).blob()
 url=URL.createObjectURL(blob)
 const data=await read(new Uint8Array(await blob.arrayBuffer()),s=>$('#status').textContent=s)
 if(data.warnings.length)throw Error(data.warnings.join(' ')+' Não foi possível validar a cobertura.')
 result(data,((performance.now()-started)/1000).toFixed(1))
 }catch(e){console.error(e);home(e.message||'Falha de leitura. Tente outro PDF.')}
}
function download(rows,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}))
 a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function result({rows,pages,start},time){
 const revised=structuredClone(rows)
 function show(){
 const r=revised.find(x=>x.issue),pending=revised.filter(x=>x.issue).length
 const changed=revised.some(x=>x.changed)
 draw(`<section class="done"><button id="back">${icon('arrow-left')}Nova tabela</button>
 <h1>Planilha gerada</h1><p>${pages.length} páginas · ${rows.length} variações · ${rows.filter(x=>x.value!==null).length} preços · ${time.replace('.',',')} s</p>
 <div class="actions"><button class="primary" id="download">${icon('download')}Baixar CSV original</button>${changed?'<button id="copy">Baixar cópia revisada</button>':''}</div>
 ${r?`<aside><strong>${icon('triangle-alert')}${pending} para conferir</strong><h2>${escape(r.product)} · ${fmt(r.value)}</h2>
 <span>${escape(r.code+' · '+r.variation)}</span><p>${escape(r.issue)}</p>
 <a href="${url}#page=${r.pg}" target="_blank" rel="noopener">Ver página ${r.pg} do PDF ↗</a>
 <div class="actions"><button id="keep">Confirmar valor</button><button id="edit">Corrigir na cópia</button></div>
 <form hidden id="change"><input required type="text" aria-label="Preço confirmado" placeholder="Ex. 1250,00" pattern="[0-9]+([,.][0-9]{1,2})?"><button>Salvar na cópia</button></form></aside>`:'<p>Sem alertas de preço pendentes.</p>'}
 <details><summary>Visualizar dados e notas do fornecedor</summary><p>Vigência a partir de ${escape(start)}. Preços unitários publicados, sem cálculo de impostos, frete ou descontos adicionais. Campos sem preço ficam vazios.</p>
 <div class="scroll"><table><thead><tr><th>Produto</th><th>Variação</th><th>Preço</th><th>Situação</th><th>Origem</th></tr></thead><tbody>${revised.map(x=>'<tr>'+[x.product+' ('+x.code+')',x.variation,fmt(x.value),x.issue||x.state+' '+x.note,'Pág. '+x.pg].map(t=>'<td>'+escape(t)+'</td>').join('')+'</tr>').join('')}</tbody></table></div></details></section>`)
 $('#back').onclick=()=>home()
 $('#download').onclick=()=>download(rows,'Precos')
 if(changed)$('#copy').onclick=()=>download(revised,'Precos-revisados')
 if(!r)return
 function accept(value){r.state=value===r.value?'Confirmado':'Corrigido';r.value=value;r.issue='';r.changed=true;show()}
 $('#keep').onclick=()=>accept(r.value)
 $('#edit').onclick=()=>{$('#change').hidden=false;$('#change input').focus()}
 $('#change').onsubmit=e=>{e.preventDefault();const n=Number($('#change input').value.replace(',','.'));if(n>0&&Number.isFinite(n))accept(n)}
 }
 show()
}
home()
