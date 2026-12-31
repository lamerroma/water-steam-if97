import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url);
const python=process.env.REACTOR_PYTHON||(process.platform==='win32'?'python':'python3');

test('Windows lab launcher and serve-pwa --open exist and are valid',()=>{
 const bat=fs.readFileSync(new URL('scripts/start-windows.bat',root),'utf8');
 assert.match(bat,/serve\.py"? --open/);
 assert.match(bat,/py -3/);
 assert.match(bat,/python/);
 assert.match(bat,/pause/);
 const py=fs.readFileSync(new URL('scripts/serve-pwa.py',root),'utf8');
 assert.match(py,/--open/);
 assert.match(py,/is_calculator_running/);
 const compiled=spawnSync(python,['-m','py_compile',fileURLToPath(new URL('scripts/serve-pwa.py',root))],{encoding:'utf8'});
 assert.equal(compiled.status,0,compiled.stderr);
 const labDoc=fs.readFileSync(new URL('docs/LAB_INSTALL_UK.md',root),'utf8');
 assert.match(labDoc,/Start_Calculator\.bat/);
 assert.match(labDoc,/#calc=/);
});

test('Packaged ZIP contains Start_Calculator.bat, LAB_INSTALL_UK.md, KAES_GUIDE_UK.md and serve.py',()=>{
 const pkg=spawnSync(process.execPath,[fileURLToPath(new URL('scripts/package-release.mjs',root))],{cwd:fileURLToPath(root),encoding:'utf8'});
 assert.equal(pkg.status,0,pkg.stderr);
 const zipPath=fileURLToPath(new URL('dist/water-steam-calculator.zip',root));
 const check=spawnSync(python,['-c','import sys, zipfile, json; z=zipfile.ZipFile(sys.argv[1]); names=set(z.namelist()); print(json.dumps({"bad":z.testzip(),"hasBat":"Start_Calculator.bat" in names,"hasDoc":"LAB_INSTALL_UK.md" in names,"hasKaes":"KAES_GUIDE_UK.md" in names,"hasServe":"serve.py" in names,"hasIndex":"index.html" in names,"count":len(names)}))',zipPath],{encoding:'utf8'});
 assert.equal(check.status,0,check.stderr);
 const info=JSON.parse(check.stdout);
 assert.equal(info.bad,null);
 assert.equal(info.hasBat,true);
 assert.equal(info.hasDoc,true);
 assert.equal(info.hasKaes,true);
 assert.equal(info.hasServe,true);
 assert.equal(info.hasIndex,true);
});
