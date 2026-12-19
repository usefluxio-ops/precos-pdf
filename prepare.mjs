import {mkdirSync,copyFileSync,existsSync} from 'node:fs'
mkdirSync('docs/lib',{recursive:true})
for(const [pkg,files] of Object.entries({
 'pdfjs-dist':['build/pdf.min.mjs','build/pdf.worker.min.mjs'],
 'tesseract.js':['dist/tesseract.min.js','dist/worker.min.js'],
 'tesseract.js-core':['tesseract-core-simd-lstm.wasm.js','tesseract-core-lstm.wasm.js'],
 '@tesseract.js-data/por':['4.0.0_best_int/por.traineddata.gz'],
 'exceljs':['dist/exceljs.min.js'], 'jspdf':['dist/jspdf.umd.min.js'], 'lucide':['dist/umd/lucide.min.js'],
 ...Object.fromEntries(['inter','space-grotesk'].map(n=>['@fontsource-variable/'+n,['files/'+n+'-latin-wght-normal.woff2']]))
})){
 for(const f of files)copyFileSync('node_modules/'+pkg+'/'+f,'docs/lib/'+f.split('/').pop())
 for(const f of ['LICENSE','LICENSE.txt','OFL.txt'])if(existsSync('node_modules/'+pkg+'/'+f))copyFileSync('node_modules/'+pkg+'/'+f,'docs/lib/'+pkg.split('/').pop()+'-'+f+'.txt')
}
if(existsSync('exemplo.pdf'))copyFileSync('exemplo.pdf','docs/exemplo.pdf')


