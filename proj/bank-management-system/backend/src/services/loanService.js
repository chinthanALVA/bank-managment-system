const db=require('../config/database');
const {AppError}=require('../utils/errors');

function calculateEmi(principal,annualRate,months){
 const p=Number(principal), r=Number(annualRate)/1200;
 if(r===0)return Number((p/months).toFixed(2));
 const emi=p*r*Math.pow(1+r,months)/(Math.pow(1+r,months)-1);
 return Number(emi.toFixed(2));
}

async function applyLoan({customerId,principal,interestRate,tenureMonths}){
 const emi=calculateEmi(principal,interestRate,tenureMonths);
 const result=await db.query(`INSERT INTO loans (customer_id,principal,interest_rate,tenure_months,monthly_emi)
 VALUES ($1,$2,$3,$4,$5) RETURNING *`,[customerId,principal,interestRate,tenureMonths,emi]);
 return result.rows[0];
}
async function decision(id,approved,userId){
 const status=approved?'APPROVED':'REJECTED';
 const result=await db.query(`UPDATE loans SET status=$1,approved_by=$2,decided_at=CURRENT_TIMESTAMP
 WHERE id=$3 AND status='PENDING' RETURNING *`,[status,userId,id]);
 if(!result.rows.length)throw new AppError('Loan is missing or already decided',409,'INVALID_LOAN_STATUS');
 return result.rows[0];
}
async function listLoans(){const r=await db.query('SELECT l.*,c.full_name FROM loans l JOIN customers c ON c.id=l.customer_id ORDER BY l.applied_at DESC');return r.rows;}
async function repayLoan(loanId,amount){
 const loan=await db.query("SELECT * FROM loans WHERE id=$1 AND status='APPROVED'",[loanId]);
 if(!loan.rows.length)throw new AppError('Approved loan not found',404,'NOT_FOUND');
 const principal=Number(loan.rows[0].principal);
 const monthlyRate=Number(loan.rows[0].interest_rate)/1200;
 const interest=Number((principal*monthlyRate).toFixed(2));
 const principalComponent=Math.max(0,Number(amount)-interest);
 const remaining=Math.max(0,Number((principal-principalComponent).toFixed(2)));
 const payment=await db.query(`INSERT INTO loan_payments (loan_id,amount,principal_component,interest_component,remaining_principal,due_date,paid_at)
 VALUES ($1,$2,$3,$4,$5,CURRENT_DATE,CURRENT_TIMESTAMP) ON CONFLICT (loan_id,due_date) DO UPDATE SET amount=loan_payments.amount+$2,paid_at=CURRENT_TIMESTAMP
 RETURNING *`,[loanId,amount,principalComponent,interest,remaining]);
 if(remaining===0)await db.query("UPDATE loans SET status='CLOSED' WHERE id=$1",[loanId]);
 return payment.rows[0];
}
module.exports={applyLoan,calculateEmi,decision,listLoans,repayLoan};
