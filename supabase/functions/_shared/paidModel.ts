// Valor gravado no banco (checks SQL e histórico) para "opção paga".
// O nome vem do primeiro modelo pago; o modelo realmente chamado é paidModel.
export const paidChoice='google/gemini-2.5-flash';
export const paidModel='google/gemini-3.1-flash-lite';
// Nome datado que o OpenRouter pode devolver para o mesmo modelo.
const paidModelSnapshot='google/gemini-3.1-flash-lite-20260507';

export function providerModel<T extends string>(model:T){
 return model===paidChoice?paidModel:model;
}
export function matchesServedModel(requested:string,served:unknown){
 const expected=providerModel(requested);
 return served===expected||(expected===paidModel&&served===paidModelSnapshot);
}
