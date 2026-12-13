const {test}=require('node:test');
const assert=require('node:assert/strict');
const closeSession=require('../electron/close-session.cjs');

test('Dois pedidos para fechar aguardam a mesma gravação e um cancelamento mantém a janela aberta',async()=>{
  let complete,attempts=0,questions=0,closed=0,blocked=0;
  const event={preventDefault(){blocked++;}};
  const close=closeSession({
    save(){attempts++;return new Promise(resolve=>{complete=resolve;});},
    ask(){questions++;return 1;},
    quit(){closed++;}
  });
  const pending=close(event);
  await close(event);
  assert.equal(attempts,1);
  assert.equal(blocked,2);
  complete(false);
  await pending;
  assert.equal(questions,1);
  assert.equal(closed,0);
  const again=close(event);
  complete(true);
  await again;
  assert.equal(closed,1);
  await close(event);
  assert.equal(blocked,3);
  assert.equal(attempts,2);
});

test('Nova tentativa exige confirmação e a saída sem salvar exige escolha explícita',async()=>{
  for(const choice of [0,2,undefined]){
    let attempts=0,closed=0;
    const close=closeSession({
      save(){return ++attempts===2;},
      ask(){return choice;},
      quit(){closed++;}
    });
    await close();
    assert.equal(attempts,choice===0?2:1);
    assert.equal(closed,choice===undefined?0:1);
  }
});
