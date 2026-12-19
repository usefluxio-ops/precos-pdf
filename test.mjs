import {chromium} from 'playwright-core'
import ExcelJS from 'exceljs'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1300,height:850}})
 p.setDefaultTimeout(30000)
 p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text())})
 await p.goto(process.argv[2]||'http://127.0.0.1:8127')
 await p.waitForSelector('#demo')
 const snap=async name=>{await p.waitForTimeout(480);await p.screenshot({path:name+'.png',fullPage:true})}
 await snap('claro')
 await p.click('#theme');await p.setViewportSize({width:390,height:844});await snap('escuro')
 await p.click('#help');for(let i=0;i<3;i++)await p.click('#guide .primary');await p.click('#theme')
 await p.setViewportSize({width:1300,height:850})
 await p.setInputFiles('#pick','docs/exemplo.pdf')
 await p.waitForSelector('#download');await snap('resultado')
 await p.click('#all');assert.equal(await p.locator('.scroll tbody tr').count(),104);await p.click('summary')
 async function save(sel,name){
 const [file]=await Promise.all([p.waitForEvent('download'),p.click(sel)])
 assert.equal(file.suggestedFilename(),name)
 await file.saveAs(name)
 if(name.endsWith('.pdf'))return
 const book=new ExcelJS.Workbook()
 await book.xlsx.readFile(name)
 assert.equal(book.worksheets.length,2)
 const sheet=book.worksheets[0]
 assert.equal(sheet.rowCount,109)
 assert.ok(sheet.autoFilter)
 return sheet.getSheetValues()
 }
 const orig=await save('#download','Precos.xlsx')
 await save('#pdf','Precos.pdf')
 assert.equal(orig[12][4],1389)
 assert.equal(orig[12][5],'Revisar')
 await p.click('#review');await p.click('#edit');await p.fill('#change input','1000,00');await p.click('#change button')
 const copy=await save('#download','Precos-revisados.xlsx')
 assert.equal(copy[12][4],1000)
 await save('#pdf','Precos-revisados.pdf')
 await p.selectOption('#version','original')
 assert.deepEqual(await save('#download','Precos.xlsx'),orig)
 await p.click('#back');await p.click('#demo')
 assert.deepEqual(await save('#download','Precos.xlsx'),orig)
 console.log('OK')
}finally{await b.close()}
