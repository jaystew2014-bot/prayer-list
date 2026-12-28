cd /home/claude/pp; rm -rf testsite/on testsite/local; mkdir -p testsite; cp -r site testsite/on; cp -r site testsite/local
echo 'window.PP_CONFIG={firebase:{apiKey:"fake",authDomain:"demo-pp.firebaseapp.com",projectId:"demo-pp",appId:"1:1:web:1",databaseURL:"http://127.0.0.1:9000/?ns=demo-pp"},emulator:{auth:9099,db:9000}};' > testsite/on/config.js
echo 'window.PP_CONFIG={firebase:null}' > testsite/local/config.js   # tests must never touch the real database
