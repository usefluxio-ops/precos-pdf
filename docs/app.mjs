import {read} from './read.mjs'
import {excel,pdf} from './export.mjs'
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
const tutorial=[
 ['Selecione o PDF','Arraste a tabela do fornecedor ou clique em “Selecionar PDF”. Para testar sem arquivo, use o exemplo da Oficina Modelo.'],
 ['Acompanhe a leitura','O sistema lê cada página e organiza produto, variação e preço. Aguarde a prévia aparecer. O PDF fica no seu navegador.'],
 ['Baixe a planilha','Escolha Excel para filtrar os preços ou PDF para consultar e imprimir. Se houver um preço suspeito, confira o PDF antes de usá-lo. Você pode baixar o arquivo sem alterar nada.']
]
function guide(i){
 const dialog=$('#guide')
 dialog.innerHTML=`<button class="close" aria-label="Fechar">${icon('x')}</button><small>Passo ${i+1} de 3</small><h2>${tutorial[i][0]}</h2><p>${tutorial[i][1]}</p><div class="actions">${i?'<button id="prev">Voltar</button>':''}<button class="primary">${i===2?'Entendi':'Próximo '+icon('arrow-right')}</button></div>`
 lucide.createIcons()
 dialog.querySelector('.close').onclick=()=>dialog.close()
 if(i)$('#prev').onclick=()=>guide(i-1)
 const next=dialog.querySelector('.primary')
 next.onclick=()=>i===2?dialog.close():guide(i+1)
 if(!dialog.open)dialog.showModal()
 next.focus()
}
$('#help').onclick=()=>guide(0)
let url
function home(msg=''){
 if(url)URL.revokeObjectURL(url)
 pick.value=''
 draw(`<section><h1>Do PDF à planilha</h1><p>Transforme a tabela do fornecedor em uma planilha Excel ou em um PDF organizado.</p>
 ${msg?'<aside role="alert">'+escape(msg)+'</aside>':''}
 <div id="drop"><div class="papers"><b>PDF</b><b>XLS</b></div>
 <h2>Arraste o PDF para cá</h2><button class="primary" id="upload">${icon('upload')}Selecionar PDF</button>
 <small>Até 10 MB • 30 páginas</small></div>
 <button id="demo">Experimentar com o PDF de exemplo ${icon('arrow-right')}</button>
 <div class="steps">${[['Envie o PDF','Ou use o exemplo.'],['Aguarde a leitura','Os preços são extraídos.'],['Baixe a planilha','Excel ou PDF.']].map(([t,s],i)=>'<button class="step" data-step="'+i+'"><em>'+(i+1)+'</em><strong>'+t+'</strong><small>'+s+'</small></button>').join(icon('arrow-right'))}</div>
 <small>O protótipo lê tabelas no formato da Oficina Modelo. Outros formatos podem gerar dados incompletos.</small>
 </section>`)
 main.querySelectorAll('.step').forEach(el=>el.onclick=()=>guide(+el.dataset.step))
 $('#upload').onclick=()=>pick.click()
 $('#demo').onclick=()=>run()
 const drop=$('#drop')
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
 drop.ondragleave=()=>drop.classList.remove('over')
 drop.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files.length)run(e.dataTransfer.files[0])}
}
pick.onchange=()=>{if(pick.files.length)run(pick.files[0])}
async function run(file){
 window.scrollTo(0,0)
 try{
 if(file&&(!/\.pdf$/i.test(file.name)||file.size>10000000))throw Error('Selecione um PDF de até 10 MB.')
 draw('<section class="loading">'+icon('loader-circle')+'<small>Passo 2 de 3</small><h2>Preparando a planilha</h2><p id="status">Abrindo PDF</p></section>')
 const blob=file||await (await fetch('./exemplo.pdf')).blob()
 url=URL.createObjectURL(blob)
 const data=await read(new Uint8Array(await blob.arrayBuffer()),s=>$('#status').textContent=s)
 if(data.warnings.length)throw Error(data.warnings.join(' ')+' Não foi possível validar a cobertura.')
 result(data,file?.name||'exemplo.pdf')
 }catch(e){console.error(e);home(e.message||'Falha de leitura. Tente outro PDF.')}
}
function result({rows,pages,start},filename){
 let useCopy=false
 const revised=structuredClone(rows)
 function show(){
 const r=revised.find(x=>x.issue),pending=revised.filter(x=>x.issue).length
 const neighbors=r?rows.filter(x=>x.code===r.code&&x.value&&x.variation.includes('Grade ')&&Math.abs(Number(x.variation.split('Grade ').pop())-Number(r.variation.split('Grade ').pop()))===1):[]
 const why=neighbors.length===2?'As grades vizinhas custam '+fmt(neighbors[0].value)+' e '+fmt(neighbors[1].value)+'. Confirme o preço com o fornecedor antes de usá-lo.':r?.issue
 const changed=revised.some(x=>x.changed)
 const selected=useCopy?revised:rows
 draw(`<section class="done"><button id="back">${icon('arrow-left')}Nova tabela</button>
 <h1>Sua planilha está pronta</h1>
 <p class="source">${escape(filename)} · ${pages.length} páginas</p>
 <div class="preview">
 <div class="line"><strong>Prévia da planilha</strong><span>${rows.length} variações</span></div>
 <table><thead><tr><th>Produto</th><th>Variação</th><th>Preço</th></tr></thead><tbody>${selected.slice(0,3).map(x=>`<tr><td>${escape(x.product)}</td><td>${escape(x.variation)}</td><td>${fmt(x.value)||escape(x.state)}</td></tr>`).join('')}</tbody></table>
 <button id="all">Ver todas as variações ${icon('arrow-down')}</button></div>
 ${changed?'<label id="choice">Versão para baixar <select id="version"><option value="original">Extração automática</option><option value="copy" '+(useCopy?'selected':'')+'>Cópia revisada</option></select></label>':''}
 <div class="actions"><button class="primary" id="download">${icon('sheet')}Baixar Excel</button><button class="report" id="pdf">${icon('file-text')}Baixar PDF</button></div>
 <small id="receipt" role="status">Excel para filtrar e editar. PDF para consultar e imprimir.</small>
 ${r?`<aside><strong>${icon('triangle-alert')}${pending===1?'1 preço merece atenção':pending+' preços merecem atenção'}</strong>
 <p>O PDF informa <b>${fmt(r.value)||'preço indefinido'}</b> para ${escape(r.product+' ('+r.code+'), '+r.variation.replace(' | ',', '))}.</p>
 <p>${escape(why)}</p><p>A planilha mantém o valor do PDF. Você pode baixá-la agora.</p>
 <button id="review" aria-expanded="false">Conferir preço ${icon('chevron-down')}</button>
 <div id="reviewbox" hidden>
 <p>Compare com o documento do fornecedor antes de decidir.</p>
 <a href="${url}#page=${r.pg}" target="_blank" rel="noopener">Abrir PDF do fornecedor na página ${r.pg} ↗</a>
 <div class="actions"><button id="keep">Manter preço</button><button id="edit">Corrigir em uma cópia</button></div>
 <form hidden id="change"><input required type="text" aria-label="Preço confirmado" placeholder="Ex. 1250,00" pattern="[0-9]+([,.][0-9]{1,2})?"><button>Salvar na cópia</button></form></div></aside>`:'<p>Sem alertas de preço pendentes.</p>'}
 <details><summary>${useCopy?'Planilha revisada':'Planilha completa'} e notas do fornecedor</summary><p>Vigência a partir de ${escape(start)}. Preços unitários publicados, sem cálculo de impostos, frete ou descontos adicionais. Campos sem preço ficam vazios.</p>
 <div class="scroll"><table><thead><tr><th>Produto</th><th>Variação</th><th>Preço</th><th>Situação</th><th>Origem</th></tr></thead><tbody>${selected.map(x=>'<tr>'+[x.product+' ('+x.code+')',x.variation,fmt(x.value),x.issue||x.state+' '+x.note,'Pág. '+x.pg].map(t=>'<td>'+escape(t)+'</td>').join('')+'</tr>').join('')}</tbody></table></div></details></section>`)
 $('#back').onclick=()=>home()
 $('#all').onclick=()=>{const d=$('details');d.open=true;d.scrollIntoView({block:'start'});$('summary').focus({preventScroll:true})}
 if(changed)$('#version').onchange=e=>{useCopy=e.target.value==='copy';show()}
 async function save(format){
  const receipt=$('#receipt'),buttons=main.querySelectorAll('#download,#pdf')
  buttons.forEach(b=>b.disabled=true)
  receipt.textContent='Preparando o arquivo…'
  try{
   const name='Precos'+(useCopy?'-revisados':'')+'.'+format
   const blob=await (format==='xlsx'?excel:pdf)(selected,filename,useCopy?'Cópia revisada':'Extração automática')
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob);a.download=name;a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),5000)
   receipt.textContent='Download iniciado. Procure '+name+' na pasta de downloads.'
  }catch(e){console.error(e);receipt.textContent='Não foi possível gerar o arquivo. Recarregue a página e tente novamente.'}
  finally{buttons.forEach(b=>b.disabled=false)}
 }
 $('#download').onclick=()=>save('xlsx')
 $('#pdf').onclick=()=>save('pdf')
 if(!r)return
 $('#review').onclick=()=>{
  const box=$('#reviewbox')
  box.hidden=!box.hidden
  $('#review').setAttribute('aria-expanded',String(!box.hidden))
  if(!box.hidden)box.scrollIntoView({block:'nearest'})
 }
 function accept(value){r.state=value===r.value?'Confirmado':'Corrigido';r.value=value;r.issue='';r.changed=true;useCopy=true;show()}
 $('#keep').onclick=()=>accept(r.value)
 $('#edit').onclick=()=>{$('#change').hidden=false;$('#change input').focus()}
 $('#change').onsubmit=e=>{e.preventDefault();const n=Number($('#change input').value.replace(',','.'));if(n>0&&Number.isFinite(n))accept(n)}
 }
 show()
}
home()


