/**
 * Misafirin ödeme tercihi, rezervasyon talebiyle kaptana giden nota eklenir. Kaptan paneli ve kaptana giden
 * e-postalar Türkçedir; bu yüzden not, sitenin dilinden bağımsız olarak Türkçe yazılır (dil dosyasında değildir).
 */
export function paymentNote({ split, onBoard, method }: { split: { now: number; rest: number } | null; onBoard: boolean; method: 'card' | 'transfer' }): string {
  const when = !split ? 'Tamamı onaydan sonra' : onBoard ? `%${split.now} onaydan sonra, %${split.rest} teknede` : `Ön ödeme (%${split.now}) + kalan`
  return [`Ödeme zamanı: ${when}`, `Ödeme yöntemi: ${method === 'card' ? 'Kredi veya banka kartı' : 'Havale / EFT'}`].join('\n')
}
