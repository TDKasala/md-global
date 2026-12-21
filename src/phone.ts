// Numéros RDC : +243 suivi de 9 chiffres commençant par 8 ou 9 (mobiles).
export function normaliserTelephone(saisie: string): string | null {
  let n = saisie.replace(/[\s\-().]/g, "");
  if (n.startsWith("+")) n = n.slice(1);
  if (n.startsWith("00")) n = n.slice(2);
  if (n.startsWith("243")) n = n.slice(3);
  else if (n.startsWith("0")) n = n.slice(1);
  if (!/^[89]\d{8}$/.test(n)) return null;
  return "+243" + n;
}

export function afficherTelephone(t: string): string {
  const n = t.replace("+243", "");
  return `+243 ${n.slice(0, 2)} ${n.slice(2, 5)} ${n.slice(5)}`;
}
