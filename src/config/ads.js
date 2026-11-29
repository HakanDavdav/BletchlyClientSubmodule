// Google AdSense yayıncı kimliği ve reklam birimleri (herkese açık değerler; ads.txt ile aynı yayıncı).
export const ADSENSE_CLIENT = 'ca-pub-4012985792459384'

export const ADSENSE_SLOTS = {
  rightBlock: '8494263106',
  // Renkleri AdSense panelinde sabit; site açık/koyu moduna göre seçilir
  postEntriesInArticle: { light: '3985714449', dark: '6420306099' },
}

// Başlık sayfasında üst seviye entry'ler arasına in-article reklam sayısı sayfadaki entry sayısına göre:
// bu sayının altında 0, ondan itibaren 1 (ortaya), ikinci eşikten itibaren 2 (yaklaşık 1/3 ve 2/3'e).
// Reklam hiçbir zaman sayfanın son entry'sinden sonra konmaz.
export const POST_ENTRIES_AD_MIN_FOR_ONE = 4
export const POST_ENTRIES_AD_MIN_FOR_TWO = 10
