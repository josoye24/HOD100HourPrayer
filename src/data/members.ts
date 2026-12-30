export const MEMBERS = [
  'Okiki Adeniran',
  'Ajuluchukwu Chidozie',
  'Oni Timileyin Abraham',
  'Oluwademilade Shaibu',
  'Oyebamiji Olubisi Benson',
  'Jesudamilare Isaac',
  'Victor Danilola',
  'Blessed Idara Williamson',
  'Ebunoluwa Ige',
  'Otteh Justina Ngozi',
  'Ijishakin Oluwadamilare',
  'Joseph Oyeniyi',
  'Olutayo Salami',
  'Temidayo Oke',
  'Adegunle Great',
  'Ojo Ayomide',
  'Adeyemi Ifeoluwa',
  'Olajumoke Lawal',
  'Olawoye Abikeola Lilian Abimbola',
  'Adenola Adebimpe',
  'Kole Olubodun',
  'Nkemdirim Okorie',
  'Yetunde Chris-Ekhoragbon',
  'Feyisayo Akidele',
  'Victor Okorie',
  'Okuseinde Oluwafunmibi Oyinlola',
  'Ichako Ogodo',
  'Badmus'
] as const

export type MemberName = (typeof MEMBERS)[number]

export function isMemberName(value: string): value is MemberName {
  return (MEMBERS as readonly string[]).includes(value)
}
