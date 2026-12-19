import * as pdf from './lib/pdf.min.mjs'
import {extract} from './parser.mjs'
pdf.GlobalWorkerOptions.workerSrc=new URL('./lib/pdf.worker.min.mjs',import.meta.url).href
export async function read(bytes,status){
 const doc=await pdf.getDocument({data:bytes,isEvalSupported:false,verbosity:0,maxImageSize:16000000}).promise
 const pages=[]
 try{
 if(doc.numPages>30)throw Error('O limite da demonstração é de 30 páginas.')
 for(let i=1;i<=doc.numPages;i++){
  const p=await doc.getPage(i)
  status('Lendo página '+i+' de '+doc.numPages)
  let tokens=(await p.getTextContent()).items.map(t=>t.str?.trim()).filter(Boolean)
  const ocr=tokens.join('').length<45
  if(ocr){
   status('Reconhecendo a imagem da página '+i+' com IA local')
   const lib=new URL('./lib/',import.meta.url).href
   const worker=await Tesseract.createWorker('por',1,{workerPath:lib+'worker.min.js',corePath:lib,langPath:lib,workerBlobURL:false})
   try{
    const ops=await p.getOperatorList(), j=ops.fnArray.indexOf(pdf.OPS.paintImageXObject)
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
    if(j>=0&&ops.fnArray.filter(f=>f===pdf.OPS.paintImageXObject).length===1){
     const img=await new Promise(ok=>p.objs.get(ops.argsArray[j][0],ok))
     canvas.width=img.width;canvas.height=img.height
     if(img.bitmap)ctx.drawImage(img.bitmap,0,0)
     else throw Error('Use uma versão recente do Chrome para ler a imagem.')
    }else{
     const viewport=p.getViewport({scale:2})
     if(viewport.width*viewport.height>16000000)throw Error('Imagem muito grande.')
     canvas.width=viewport.width;canvas.height=viewport.height
     await p.render({canvasContext:ctx,viewport}).promise
    }
    await worker.setParameters({tessedit_pageseg_mode:'6'})
    tokens=(await worker.recognize(canvas)).data.text.split('\n').map(s=>s.trim()).filter(Boolean)
        await worker.setParameters({tessedit_pageseg_mode:'11'})
        const check=(await worker.recognize(canvas)).data.text
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
    for(let k=0;k<pixels.data.length;k+=4)pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=pixels.data[k]>168?255:0
    ctx.putImageData(pixels,0,0)
    const binary=(await worker.recognize(canvas)).data.text.replace(/([A-Z]+-)O(?=\d)/g,'$10')
    tokens=tokens.map(line=>line.replace(/^([A-Z]+-)O(\d{2,})\b/, (raw,prefix,digits)=>binary.includes(prefix+digits)?prefix+digits:raw))
    for(const v of tokens.join(' ').match(/\d[\d.]*,\d{2}/g)||[])if(!check.includes(v))throw Error('Divergência entre leituras da imagem. Confira a página '+i+'.')
   }finally{await worker.terminate()}
  }
  pages.push({tokens,ocr})
 }
 status('Conferindo variações, erratas e valores')
 return {...extract(pages),pages}
 }finally{await doc.destroy()}
}



