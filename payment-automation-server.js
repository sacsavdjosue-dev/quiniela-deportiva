/* QuiniFut · Automatización de abonos VALIDADOS al registrar V3 (liquidación completa).
 * Instalar ANTES de installPayments(app,pool,requireAdmin) en server.js.
 * Las rutas POST/PATCH existentes permanecen iguales para el navegador.
 * Las operaciones y el estatus de la quiniela se guardan en una transacción.
 */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const methods=new Set(['transferencia','deposito']);
const CENTS_MAX=1000000000;
const amountToCents=value=>{
  const text=String(value??'').trim();
  if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(text))return null;
  const [whole,dec='']=text.split('.');
  const cents=Number(whole)*100+Number(dec.padEnd(2,'0'));
  return Number.isSafeInteger(cents)&&cents>0&&cents<=CENTS_MAX?cents:null;
};
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
  !Number.isNaN(Date.parse(value+'T00:00:00Z'))&&
  new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;

export function installPaymentAutomation(app,pool,requireAdmin){
  // Registrar cualquier abono -> movimiento VALIDADO, y quiniela RECIBIDA/PAGADA según saldo.
  app.post('/api/admin/payments',requireAdmin,async(req,res,next)=>{
    const {folio,amount,method,reference='',note='',paidOn,paymentKey}=req.body||{};
    const cents=amountToCents(amount);
    if(typeof folio!=='string'||!folio||folio.length>80||cents===null||
       !methods.has(method)||typeof reference!=='string'||reference.length>80||
       typeof note!=='string'||note.length>300||!validDate(paidOn)||
       typeof paymentKey!=='string'||!UUID.test(paymentKey))
      return res.status(400).json({error:'Revisa folio, importe, fecha, medio de pago y referencia.'});
    const client=await pool.connect();
    try{
      await client.query('BEGIN');
      // Lock por folio: bloquea altas/validaciones/anulaciones concurrentes.
      const bet=await client.query('SELECT id,amount,status FROM bets WHERE folio=$1 FOR UPDATE',[folio]);
      if(!bet.rowCount){await client.query('ROLLBACK');return res.status(404).json({error:'Folio no encontrado.'})}
      const betId=bet.rows[0].id;
      const prior=await client.query('SELECT *,paid_on::text AS paid_on_text FROM bet_payments WHERE payment_key=$1',[paymentKey]);
      if(prior.rowCount){
        const p=prior.rows[0];
        const same=String(p.bet_id)===String(betId)&&Number(p.amount_cents)===cents&&
          p.method===method&&p.reference===reference.trim()&&p.note===note.trim()&&
          p.paid_on_text===paidOn;
        await client.query('COMMIT');
        if(!same)return res.status(409).json({error:'Clave de abono reutilizada con otros datos.'});
        return res.json({ok:true,id:p.id,replayed:true,payment_state:p.state,bet_status:bet.rows[0].status});
      }
      const sums=await client.query(`SELECT COALESCE(SUM(amount_cents),0)::bigint AS reserved
        FROM bet_payments WHERE bet_id=$1 AND state IN ('pendiente','validado')`,[betId]);
      if(Number(sums.rows[0].reserved)+cents>Number(bet.rows[0].amount)*100){
        await client.query('ROLLBACK');
        return res.status(409).json({error:'El importe supera el saldo disponible, incluidos abonos pendientes de validar.'});
      }
      // El operador afirma que ya verificó el ingreso ANTES de capturarlo.
      // Registrar el movimiento como VALIDADO desde el inicio, sin segundo paso.
      const ins=await client.query(`INSERT INTO bet_payments
        (bet_id,amount_cents,method,reference,note,paid_on,payment_key,state,validated_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,'validado',now()) RETURNING id`,
        [betId,cents,method,reference.trim(),note.trim(),paidOn,paymentKey]);
      const totals=await client.query(`SELECT
        COALESCE(SUM(amount_cents) FILTER (WHERE state='validado'),0)::bigint AS validated_cents,
        COALESCE(SUM(amount_cents) FILTER (WHERE state='pendiente'),0)::bigint AS reviewing_cents
        FROM bet_payments WHERE bet_id=$1`,[betId]);
      const validated=BigInt(totals.rows[0].validated_cents);
      const reviewing=BigInt(totals.rows[0].reviewing_cents);
      const due=BigInt(bet.rows[0].amount)*100n;
      // PAGADA solo si la suma VALIDADA equivale al total de la quiniela.
      const status=due>0n&&validated>=due?'pagada':'recibida';
      await client.query(`UPDATE bets SET status=$2,updated_at=now() WHERE id=$1`,[betId,status]);
      await client.query('COMMIT');
      return res.status(201).json({ok:true,id:ins.rows[0].id,replayed:false,
        payment_state:'validado',bet_status:status,status,
        validated_cents:Number(validated),reviewing_cents:Number(reviewing),
        balance_cents:Number(due>validated?due-validated:0n)});
    }catch(e){await client.query('ROLLBACK');next(e)}finally{client.release()}
  });

  // Validar o anular -> recalcular segun la suma VALIDADA y el total de la quiniela.
  app.patch('/api/admin/payments/:id',requireAdmin,async(req,res,next)=>{
    const id=Number(req.params.id);
    const action=String(req.body?.action||'');
    const reason=String(req.body?.reason||'').trim();
    if(!Number.isSafeInteger(id)||id<1||!['validate','void'].includes(action)||
       (action==='void'&&(!reason||reason.length>250)))
      return res.status(400).json({error:'Acción o motivo de anulación inválido.'});
    const client=await pool.connect();
    try{
      await client.query('BEGIN');
      const locator=await client.query('SELECT bet_id FROM bet_payments WHERE id=$1',[id]);
      if(!locator.rowCount){await client.query('ROLLBACK');return res.status(404).json({error:'Abono no encontrado.'})}
      const betId=locator.rows[0].bet_id;
      const bet=await client.query('SELECT id,amount FROM bets WHERE id=$1 FOR UPDATE',[betId]);
      if(!bet.rowCount){await client.query('ROLLBACK');return res.status(404).json({error:'Quiniela no encontrada.'})}
      const current=await client.query('SELECT state FROM bet_payments WHERE id=$1 FOR UPDATE',[id]);
      const state=current.rows[0]?.state;
      const replay=(action==='validate'&&state==='validado')||(action==='void'&&state==='anulado');
      if(!replay && (state==='anulado'||(action==='validate'&&state!=='pendiente'))){
        await client.query('ROLLBACK');
        return res.status(409).json({error:'Este abono ya no permite la acción solicitada.'});
      }
      if(!replay){
        if(action==='validate'){
          await client.query(`UPDATE bet_payments SET state='validado',validated_at=now()
            WHERE id=$1`,[id]);
        }else{
          await client.query(`UPDATE bet_payments SET state='anulado',voided_at=now(),void_reason=$2
            WHERE id=$1`,[id,reason]);
        }
      }
      const totals=await client.query(`SELECT
        COALESCE(SUM(amount_cents) FILTER(WHERE state='validado'),0)::bigint AS validated_cents,
        COALESCE(SUM(amount_cents) FILTER(WHERE state='pendiente'),0)::bigint AS reviewing_cents
        FROM bet_payments WHERE bet_id=$1`,[betId]);
      const validated=BigInt(totals.rows[0].validated_cents);
      const reviewing=BigInt(totals.rows[0].reviewing_cents);
      const due=BigInt(bet.rows[0].amount)*100n;
      // Solo la liquidacion TOTAL validada acredita la quiniela como PAGADA.
      // Un abono parcial, incluso ya validado, conserva el estatus RECIBIDA.
      const status=due>0n && validated>=due ? 'pagada'
        : validated>0n || reviewing>0n ? 'recibida' : 'pendiente';
      await client.query(`UPDATE bets SET status=$2,updated_at=now() WHERE id=$1`,[betId,status]);
      await client.query('COMMIT');
      return res.json({ok:true,replayed:replay,status,validated_cents:Number(validated),reviewing_cents:Number(reviewing),balance_cents:Number(due>validated?due-validated:0n)});
    }catch(e){await client.query('ROLLBACK');next(e)}finally{client.release()}
  });
}

/* Repara estatus de quinielas con movimientos anteriores; NO convierte pagos
 * historicos pendientes en validados sin evidencia. No modifica folios sin pagos
 * ni el estado historico 'validada'. Ejecutar tras installPayments. */
export async function reconcilePaymentStatuses(pool){
  const result=await pool.query(`WITH amounts AS (
    SELECT b.id, b.amount::bigint*100 AS due_cents,
      COALESCE(SUM(p.amount_cents) FILTER (WHERE p.state='validado'),0)::bigint AS validated_cents,
      COALESCE(SUM(p.amount_cents) FILTER (WHERE p.state='pendiente'),0)::bigint AS reviewing_cents
    FROM bets b JOIN bet_payments p ON p.bet_id=b.id
    GROUP BY b.id,b.amount
  ), status_calculated AS (
    SELECT id, CASE
      WHEN due_cents>0 AND validated_cents>=due_cents THEN 'pagada'
      WHEN validated_cents>0 OR reviewing_cents>0 THEN 'recibida'
      ELSE 'pendiente' END AS next_status
    FROM amounts
  )
  UPDATE bets b SET status=sc.next_status,updated_at=now()
  FROM status_calculated sc
  WHERE b.id=sc.id AND b.status<>sc.next_status
    AND b.status IN ('pendiente','recibida','pagada')`);
  return result.rowCount;
}
