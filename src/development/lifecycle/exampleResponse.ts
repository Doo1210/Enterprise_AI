// Only public examples are shared with the anonymous experience page.
export function exampleResponse(input:string,has:(id:string)=>boolean){
  if(/订单|PO-/i.test(input)&&has('orders')){
    const order=input.match(/PO-\d+/i)
    return order?{id:'orders',text:order[0]+' · 供应商为华东精工，金额 12,800 元，待收货。'}:{text:'请补充订单号。'}
  }
  if(/尺寸|公差/.test(input)&&has('check'))return {id:'check',text:'图纸尺寸校验完成，超出公差的尺寸需复核。'}
  if(/库存|缺料/.test(input)&&has('stock'))return {id:'stock',text:'库存查询完成，物料 A-102 可用库存 36 件。'}
}
