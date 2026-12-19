import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1300,height:850}})
 p.setDefaultTimeout(13000)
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
 await file.saveAs(name);return readFileSync(name,'utf8')
 }
 const orig=await save('#download','Precos.csv')
 assert.equal(orig.trim().split('\n').length,105)
 for(const v of ['7940,00','7.490,00','1389,00','1390,00','2350,00','Juçara','CAL-01','31/03/2027','31/01/2027','IPE-04'])assert.ok(orig.includes(v),v)
 await p.click('#review');await p.click('#edit');await p.fill('#change input','1000,00');await p.click('#change button')
 assert.notEqual(await save('#copy','teste.csv'),orig)
 assert.equal(await save('#download','teste.csv'),orig)
 await p.click('#back');await p.click('#demo')
 assert.equal(await save('#download','teste.csv'),orig)
 console.log('OK')
}finally{await b.close()}

