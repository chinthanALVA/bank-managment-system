jest.mock('../src/config/database', () => ({
  connect: jest.fn(),
  query: jest.fn()
}));

const db = require('../src/config/database');
const service = require('../src/services/transactionService');

function mockClient(accountRows, duplicateRow = null) {
  const queries=[];
  const client={
    release:jest.fn(),
    query:jest.fn(async (sql,params)=>{
      queries.push({sql,params});
      if(sql==='BEGIN'||sql==='COMMIT'||sql==='ROLLBACK')return {rows:[]};
      if(sql.includes('FROM transactions WHERE idempotency_key'))return {rows:duplicateRow?[duplicateRow]:[]};
      if(sql.includes('FROM accounts')&&sql.includes('FOR UPDATE'))return {rows:accountRows};
      if(sql.includes('COALESCE(SUM(amount)'))return {rows:[{total:'0'}]};
      if(sql.includes('INSERT INTO transactions'))return {rows:[{id:'tx-1',type:'TRANSFER_OUT',amount:params[2]}]};
      return {rows:[]};
    })
  };
  db.connect.mockResolvedValue(client);
  return client;
}

describe('transaction transfer safety',()=>{
  test('returns existing transfer for duplicate idempotency key',async()=>{
    const existing={id:'existing-tx',idempotency_key:'same-key'};
    mockClient([],existing);
    const result=await service.transfer({fromAccountId:'a',toAccountId:'b',amount:100,idempotencyKey:'same-key',performedBy:'u'});
    expect(result).toEqual(existing);
  });

  test('rolls back an overdraft attempt',async()=>{
    const client=mockClient([
      {id:'a',balance:'100.00',minimum_balance:'50.00',daily_limit:'1000.00',status:'ACTIVE'},
      {id:'b',balance:'20.00',minimum_balance:'0.00',daily_limit:'1000.00',status:'ACTIVE'}
    ]);
    await expect(service.transfer({fromAccountId:'a',toAccountId:'b',amount:100,idempotencyKey:'overdraft-key',performedBy:'u'})).rejects.toMatchObject({code:'OVERDRAFT_PREVENTED'});
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  });

  test('rejects transfer to the same account',async()=>{
    await expect(service.transfer({fromAccountId:'a',toAccountId:'a',amount:10,performedBy:'u'})).rejects.toMatchObject({code:'VALIDATION_ERROR'});
  });
});
