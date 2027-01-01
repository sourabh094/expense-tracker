import { query } from '../config/db.js';

const columns = `id AS "_id", user_id AS "userId", type, amount, reason, category,
  transaction_date AS "transactionDate", created_at AS "createdAt", updated_at AS "updatedAt"`;
function map(row) {
  if (!row) return null;
  const tx = { ...row, _id: String(row._id), userId: String(row.userId), amount: Number(row.amount) };
  tx.save = async () => {
    const { rows } = await query(`UPDATE transactions SET type=$1,amount=$2,reason=$3,category=$4,transaction_date=$5,updated_at=now() WHERE id=$6 RETURNING ${columns}`,
      [tx.type,tx.amount,tx.reason,tx.category,tx.transactionDate,tx._id]);
    Object.assign(tx, map(rows[0])); return tx;
  };
  tx.deleteOne = () => query('DELETE FROM transactions WHERE id=$1',[tx._id]);
  return tx;
}
function whereFrom(filter, params) {
  const clauses=[];
  for (const [key,value] of Object.entries(filter || {})) {
    const col={_id:'id',userId:'user_id',transactionDate:'transaction_date',createdAt:'created_at'}[key] || key;
    if (value && typeof value==='object' && !(value instanceof Date)) {
      if (value.$gte !== undefined) { params.push(value.$gte); clauses.push(`${col} >= $${params.length}`); }
      if (value.$lte !== undefined) { params.push(value.$lte); clauses.push(`${col} <= $${params.length}`); }
      if (value.$lt !== undefined) { params.push(value.$lt); clauses.push(`${col} < $${params.length}`); }
      if (value.$gt !== undefined) { params.push(value.$gt); clauses.push(`${col} > $${params.length}`); }
      if (value.$regex !== undefined) { params.push(value.$regex); clauses.push(`reason ~* $${params.length}`); }
    } else { params.push(value); clauses.push(`${col} = $${params.length}`); }
  }
  return clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
}
class FindQuery {
  constructor(filter) { this.filter=filter; this.order=''; this.offset=0; this.max=null; }
  sort(spec) { const keys=Object.entries(spec).map(([k,v])=>`${({transactionDate:'transaction_date',createdAt:'created_at',_id:'id'}[k]||k)} ${v<0?'DESC':'ASC'}`); this.order=` ORDER BY ${keys.join(',')}`; return this; }
  skip(n) { this.offset=n; return this; }
  limit(n) { this.max=n; return this; }
  select() { return this; }
  lean() { return this.exec(); }
  async exec() {
    const params=[]; let sql=`SELECT ${columns} FROM transactions${whereFrom(this.filter,params)}${this.order}`;
    if (this.max !== null) { params.push(this.max); sql+=` LIMIT $${params.length}`; }
    if (this.offset) { params.push(this.offset); sql+=` OFFSET $${params.length}`; }
    const {rows}=await query(sql,params); return rows.map(map);
  }
  then(resolve,reject) { return this.exec().then(resolve,reject); }
}

function field(row, expr) {
  if (typeof expr==='string' && expr.startsWith('$')) return row[expr.slice(1)];
  if (expr && expr.$dateToString) {
    const {format,date,timezone}=expr.$dateToString;
    const d=new Date(field(row,date));
    const local=new Date(d.getTime()+(timezone==='Asia/Kolkata'?330:0)*60000);
    const yyyy=local.getUTCFullYear(), mm=String(local.getUTCMonth()+1).padStart(2,'0'), dd=String(local.getUTCDate()).padStart(2,'0');
    return format==='%Y-%m'?`${yyyy}-${mm}`:`${yyyy}-${mm}-${dd}`;
  }
  return expr;
}
function matches(row, filter={}) {
  for (const [key,expected] of Object.entries(filter)) {
    if (key==='$and') { if (!expected.every(x=>matches(row,x))) return false; continue; }
    const actual=field(row,`$${key}`);
    if (expected && typeof expected==='object' && !(expected instanceof Date)) {
      if (expected.$gte!==undefined && actual < expected.$gte) return false;
      if (expected.$lte!==undefined && actual > expected.$lte) return false;
      if (expected.$lt!==undefined && actual >= expected.$lt) return false;
      if (expected.$gt!==undefined && actual <= expected.$gt) return false;
      if (expected.$regex!==undefined && !(new RegExp(expected.$regex, expected.$options||'')).test(actual||'')) return false;
    } else if (actual instanceof Date || expected instanceof Date) {
      if (new Date(actual).getTime()!==new Date(expected).getTime()) return false;
    } else if (String(actual)!==String(expected)) return false;
  }
  return true;
}
function value(row, expr) {
  if (expr?.$cond) { const [condition,yes,no]=expr.$cond; return value(row,condition)?value(row,yes):value(row,no); }
  if (expr?.$eq) { const [a,b]=expr.$eq; return field(row,a)===field(row,b); }
  return field(row,expr);
}
async function runPipeline(data,pipeline) {
  let rows=data;
  for (const stage of pipeline) {
    if (stage.$match) rows=rows.filter(row=>matches(row,stage.$match));
    else if (stage.$sort) rows=[...rows].sort((a,b)=>{for(const [key,dir] of Object.entries(stage.$sort)){const av=field(a,`$${key}`),bv=field(b,`$${key}`);if(av<bv)return -dir;if(av>bv)return dir;}return 0;});
    else if (stage.$limit) rows=rows.slice(0,stage.$limit);
    else if (stage.$group) {
      const groups=new Map();
      for(const row of rows){const id=value(row,stage.$group._id);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(row);}
      rows=[...groups.entries()].map(([id,items])=>{const out={_id:id};for(const [name,expr] of Object.entries(stage.$group)){if(name==='_id')continue;if(expr.$sum!==undefined)out[name]=items.reduce((sum,row)=>sum+Number(value(row,expr.$sum)||0),0);}return out;});
    } else if (stage.$facet) {
      const result={};for(const [name,sub] of Object.entries(stage.$facet))result[name]=await runPipeline(rows,sub);rows=[result];
    }
  }
  return rows;
}

export class Transaction {
  static find(filter={}) { return new FindQuery(filter); }
  static async findOne(filter={}) { return (await new FindQuery(filter).limit(1).exec())[0]||null; }
  static async countDocuments(filter={}) { const params=[];const {rows}=await query(`SELECT COUNT(*) AS count FROM transactions${whereFrom(filter,params)}`,params);return Number(rows[0].count); }
  static async distinct(fieldName,filter={}) { const params=[];const col=({userId:'user_id'}[fieldName]||fieldName);const {rows}=await query(`SELECT DISTINCT ${col} AS value FROM transactions${whereFrom(filter,params)}`,params);return rows.map(r=>r.value); }
  static async create(data) {
    const {rows}=await query(`INSERT INTO transactions(user_id,type,amount,reason,category,transaction_date) VALUES($1,$2,$3,$4,$5,$6) RETURNING ${columns}`,[data.userId,data.type,data.amount,data.reason,data.category||'Other',data.transactionDate]);
    return map(rows[0]);
  }
  static async aggregate(pipeline) {
    const {rows}=await query(`SELECT ${columns} FROM transactions`);
    return runPipeline(rows.map(map),pipeline);
  }
}
