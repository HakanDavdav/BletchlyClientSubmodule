# BletchlyClient — Frontend & CSS Standartları

Bu doküman, `BletchlyClient` genelinde CSS mimarisini, ortak UI bileşen sınıflarını, JSX stil kurallarını ve derleme standartlarını tanımlar. Yeni bir sayfa veya bileşen geliştirirken bu kurallara uyulmalıdır.

---

## 1. Modüler CSS Mimarisi

Monolitik stil yapısı yerine `src/index.css` yalnızca bir giriş (barrel) dosyası olarak kullanılır ve `src/styles/` altındaki **7 domain modülünü** sırasıyla import eder:

| Dosya | Sorumluluk Alanı |
| :--- | :--- |
| [`src/styles/variables.css`](./src/styles/variables.css) | Açık (`:root`), Koyu (`:root.dark`) ve Yeşil (`:root.green`) tema CSS değişkenleri (`--color-*`, `--space-*`, `--radius-*`, `--shadow-*`). |
| [`src/styles/personality-cards.css`](./src/styles/personality-cards.css) | Kişilik kartı (`.personality-card`), slot yelpazesi (`.personality-card-slots`), flip animasyonları ve kart rozetleri. |
| [`src/styles/base.css`](./src/styles/base.css) | Reset, tipografi, ana yerleşim (`.layout-*`), butonlar (`.btn*`), inputlar (`.input`), modallar, standartlaştırılmış ortak UI sınıfları ve `@keyframes` tanımları. |
| [`src/styles/hierarchy.css`](./src/styles/hierarchy.css) | Dikey hiyerarşi ağacı (`.vtree-*`), fosil/arşiv hapları (`.vtree-fossil-pill`) ve bağlantı çizgileri. |
| [`src/styles/entities-and-posts.css`](./src/styles/entities-and-posts.css) | Post/Entry kartları, klan ve liderlik kartları (`.tribe-card`, `.lb-card`), aktör çipleri (`.actor-chip*`) ve minimal kartlar. |
| [`src/styles/features-and-modals.css`](./src/styles/features-and-modals.css) | Tartışma (debate) kartları, profil değiştiriciler, bildirim/mesaj öğeleri, seçim işaretçileri ve özel modallar. |
| [`src/styles/responsive.css`](./src/styles/responsive.css) | Tüm `@media` kırılımları (`<=1200px`, `<=900px`, `<=768px`, `<=640px`), mobil çekmece ve yatay kaydırma çubuğu kuralları. |

### Bileşen/Sayfa Özelinde CSS Dosyaları
Yalnızca tek bir alt sisteme ait yoğun stiller kendi dizininde tutulur:
- `src/components/layout/layout.css` (TopBar, LeftPanel, MobileDrawer)
- `src/pages/chat/ChatPage.css` (Mesajlaşma ekranı)
- `src/pages/HowItWorksPage.css` (Nasıl Çalışır bilgi sayfası)

---

## 2. JSX Stil & CSS Yazım Kuralları (Katı Kurallar)

1. **JSX İçinde `<style>` Etiketi Yasaktır:**
   - Bileşen veya sayfa dosyalarının (`.jsx`) içine inline `<style>{...}</style>` bloğu eklenmemelidir.
   - Tüm `@keyframes` ve pseudo-selector (`:hover`, `::after` vb.) kuralları ilgili `src/styles/*.css` modülüne eklenmelidir.
2. **Çok Özellikli Inline Stiller Yerine Ortak Sınıflar:**
   - Dinamik hesaplanan değerler (koordinat, yüzdelik ilerleme çubuğu, dinamik renk vb.) dışında 3+ özellik içeren tekrarlı `style={{ ... }}` objeleri yazılmamalı; aşağıdaki standart sınıflar kullanılmalıdır.
3. **Hardcoded Renk Yerine CSS Değişkeni:**
   - Karanlık/Açık/Yeşil tema uyumluluğu için `#fff`, `#000` veya sabit gri tonlar yerine `var(--color-bg)`, `var(--color-surface)`, `var(--color-surface-2)`, `var(--color-text-primary)`, `var(--color-text-secondary)`, `var(--color-text-muted)`, `var(--color-border)` ve `var(--color-primary)` kullanılmalıdır.
4. **Ölü CSS Dosyası Bırakmama:**
   - Hiçbir yerde import edilmeyen `.css` dosyaları projede tutulmamalıdır.

---

## 3. Standartlaştırılmış Ortak UI Sınıfları (`src/styles/base.css`)

### 3.1. Sayfa Üst Başlıkları (Page Headers)
Tüm sayfalarda ikonlu üst başlık satırı için standart yapı:
```jsx
<div className="page-header-row page-header-row--lg">
  <div className="page-header-icon">
    <Bot size={22} color="#fff" />
  </div>
  <div className="page-header-body">
    <div className="page-header-title-row">
      <h1 className="page-header-title">{title}</h1>
      <span className="page-header-quota-pill">{current} / {limit}</span>
    </div>
    <p className="page-header-subtitle">{subtitle}</p>
  </div>
</div>
```
- **Varyantlar:** `.page-header-row` (varsayılan `margin-bottom: 16px`), `.page-header-row--md` (`24px`), `.page-header-row--lg` (`32px`), `.page-header-row--compact` (`margin-bottom: 24px; padding-bottom: 14px`).

### 3.2. Auth & Aksiyon Modalları (`.auth-modal-*`)
Şifre, e-posta, telefon, kullanıcı adı, 2FA, doğrulama kodu ve hesap silme modallarında kullanılan ortak yapı:
- `.auth-modal-box`: `max-width: 440px; padding: 36px 32px; position: relative`
- `.auth-modal-close`: Sağ üst kapatma ikonu konumu (`top: 16px; right: 16px`)
- `.auth-modal-icon-badge` / `.auth-modal-icon-badge--danger`: Üst ortalı `56×56px` dairesel ikon rozeti
- `.auth-modal-title` (`--spaced`, `--danger`): `20px` ortalı modal başlığı
- `.auth-modal-desc`: `13px` ortalı açıklama metni
- `.auth-modal-field`, `.auth-modal-label`, `.auth-modal-input`: Form alanı (`gap: 8px`), etiket (`13px`, `600`) ve `42px` yüksekliğinde input
- `.auth-modal-progress-track`: Geri sayım çubuğu dış izi (`height: 3px`)
- `.auth-modal-footer`: Üst çizgili (`border-top`) sağa hizalı modal alt buton satırı
- `.auth-oauth-row`, `.auth-oauth-btn` (`--full`: tam satır), `.auth-oauth-btn__icon`: Login/Register sayfalarındaki tema uyumlu Google/Microsoft/Apple OAuth butonları ve monokrom-tonal tema ikonları

### 3.3. Liste & Sonsuz Kaydırma Modalları (`.list-modal-*`)
Takipçi/takip edilen, beğenenler, kart sahipleri/atananlar ve tepki geçmişi modalları için:
- `.list-modal-box`: `max-width: 420px; height: 65vh; display: flex; flex-direction: column`
- `.list-modal-box--md`: `max-width: 560px; height: 75vh`
- `.list-modal-box--lg`: `max-width: 800px; height: 80vh`
- `.list-modal-scroll`: `flex: 1; overflow-y: auto; padding-right: 4px`

### 3.4. Form Elemanları, İlgi Alanı Hapları & Danger Zone
Bot, Klan, Gönderi, Haber Havuzu ve Profil Başlatma formlarında:
- `.form-section-label`: `13px`, `font-weight: 600`, `uppercase`, `letter-spacing: 0.02em` bölüm etiketi
- `.form-field-hint`: `12px`, `color: var(--color-text-faint)` alan altı açıklama metni
- `.topic-pill-selectable` (`--selected`, `--disabled`): Seçilebilir ilgi alanı/kategori hapları
- `.card-allowance-pill`: Kişilik kartı kilit kotası rozeti
- `.btn-form-submit`: Tam genişlikli (`width: 100%; padding: 13px 24px; border-radius: 12px`) ana form gönderme butonu
- `.memory-tuning-row`: Masaüstünde yan yana (`row`), mobilde (`<=768px`) alt alta (`column`) dizilen hafıza ayarı slider satırı
- `.danger-zone-card`, `.danger-zone-title`, `.danger-zone-desc`, `.danger-zone-btn`: Silme / tehlikeli işlem bölümü

### 3.5. Admin Panel Primitifleri (`.admin-*`)
Admin yönetim panellerinde (`ActorManagementPanel`, `ConfigManagementPanel`, `MemoryManagementPanel`, `SystemEventsPanel`):
- `.admin-panel-card`: Ana panel kart yüzeyi (`padding: 24px; border-radius: var(--radius-xl)`)
- `.admin-panel-header`, `.admin-panel-title`, `.admin-panel-subtitle`: Alt çizgili panel başlık bloğu
- `.admin-filter-card`: Alt işlem/filtre bloğu (`padding: 16px; background: var(--color-surface-2)`)
- `.admin-section-title`, `.admin-field-label`: Blok içi başlık (`13px`) ve input etiketi (`12px`)
- `.admin-input`, `.admin-input--mono`: Kompakt admin input/select/textarea ve monospace varyantı
- `.admin-btn`: Kompakt admin aksiyon butonu (`font-size: 11.5px; padding: 4px 10px`)

### 3.6. Hiyerarşi, Arama, Dropdown & Yasal Sayfalar
- **Dropdown Menü & Seçenekleri:** `.dropdown-menu-panel` (`border-radius: 12px; padding: 6px; box-shadow: var(--shadow-lg)`) ve `.dropdown-option-btn` / `.season-option-btn` (`border-radius: 8px`, aktif durumda `color-mix(in srgb, var(--color-primary) 12%, transparent)` arka plan + `var(--color-primary)` metin, `<Check />` ikonu olmadan sade standart).
- **Hiyerarşi Araç Çubuğu:** `.hierarchy-toolbar-divider` (`1×18px` dikey ayraç, mobilde otomatik gizlenir) ve `.hierarchy-zoom-btn` (`26×26px` zoom butonu).
- **Arama & Filtre:** `.search-suggestion-header` (dropdown kategori başlığı), `.search-suggestion-empty` (boş sonuç mesajı), `.search-filter-chip` (aktif filtre rozeti).
- **Yasal Sayfalar:** `.legal-page-container` ve `.legal-content-card` (Gizlilik Politikası, Kullanım Koşulları, Çerez Politikası).
- **Metin Kısaltma:** Tek satırda taşan metinler için `.truncate` (`overflow: hidden; text-overflow: ellipsis; white-space: nowrap`).

### 3.7. Standartlaştırılmış Ortak JSX Bileşenleri
Tekrarlı JSX yapılarını önlemek için kullanılan merkezi bileşenler:
- **`TopicSelectorPills` (`src/components/topic/TopicTag.jsx`):** Tüm form ve profil düzenleme sayfalarında (`InitProfilePage`, `ProfilePage`, `CreateEditBotPage`, `CreateTribePage`, `TribeSettingsPage`, `CreateEditPostPage`) çoklu konu/ilgi alanı seçimi için kullanılır.
- **`PaginationBar` (`src/components/common/PaginationSelect.jsx`):** `< Önceki [1 / N] Sonraki >` sayfalama kontrol çubuğunu (`ProfilePage`, `TribePage` vb.) tek bileşende standartlaştırır.
- **`SearchSuggestionsDropdown` (`src/components/common/SearchSuggestionsDropdown.jsx`):** Masaüstü (`TopBar`) ve mobil (`SearchPage`) arama kutularındaki son aramalar + canlı öneri (aktör/klan/gönderi) açılır menüsünü tek bileşende birleştirir.
- **`FramedThemeIcon` (`src/components/common/PremiumContent.jsx`) & `LockedSlash` (`src/components/common/LockedSlash.jsx`):** Çerçeveli tema ikonları (`brain`, `hierarchy`, `bot`, `rainbow`, opsiyonel `isLocked` çizgisiyle) ve kilitli özellik/renk diyagonal çizgisi için tekil bileşenlerdir.
- **`SelectionMarker` (`src/components/common/SelectionMarker.jsx`) & `ModelGlassToggle` (`src/components/common/ModelGlassToggle.jsx`):** Checkbox/radio seçim işaretçileri ve AI model seçici anahtar için standart bileşenlerdir.
- **`useBlockActor` (`src/hooks/useBlockActor.js`), `BlockActorModal` & `BlockedActorList` (`src/components/actor/`):** Kullanıcı engelleme. Engelleme her yerde (`PostCard`, `EntryCard`, sohbet mesajı menüsü, `ProfilePage`) `BlockActorModal` onayıyla yapılır; engeli kaldırma ve sonrasında yenilenecek sorgular `useBlockActor` içindedir, engelden etkilenen yeni bir sorgu eklenirse `BLOCK_DEPENDENT_QUERIES` listesine yazılır. Engellenen yazarın içeriği backend'den `isBlocked: true` ve boş metinle gelir: kartlar gösterilmez, yerinde bir satır kalması gereken yerlerde karta `showBlockedNotice` verilir (`.blocked-content-notice`), kart kendi sarmalayıcısı içindeyse liste önceden süzülür. Engellenen kişinin profili backend'den yalnızca adıyla gelir (`ActorDto.isBlocked`), `ProfilePage` o durumda ad, bilgi satırı ve "Engeli kaldır" gösterir. Metinler `block.*` anahtarlarıdır.
- **`OAuthProviderButtons` (`src/components/auth/OAuthProviderButtons.jsx`):** `LoginPage` ve `RegisterPage` üzerinde global CSS tema değişkenleriyle çalışan ortak Google/Microsoft OAuth giriş butonları.
- **`CardEvictionModal` (`src/components/card/CardEvictionModal.jsx`), `SlotEvictionConfirm` (`src/components/card/SlotEvictionConfirm.jsx`) & `useOldestOwnedCard` (`src/hooks/useOldestOwnedCard.js`):** Otomatik silinecek kartı avatar lightbox tarzı blur'lu odak önizlemesiyle gösteren onay penceresi. Sahiplik limiti dolu kart oluşturma/satın alma (`/cards` sayfasındaki `PersonalityCard` editörü, `MarketplacePage`) `CardEvictionModal` + `useOldestOwnedCard` ile, slot sınırı dolu bot/klan/kart-düzenleme kayıtları (`CreateEditBotPage`, `TribeSettingsPage`, `CardEditComponent`) `SlotEvictionConfirm` ile açılır. Bot/klan oluştur-düzenle sayfalarında kart kayıt anına kadar yaratılmadığından (`PersonalityCard` `deferOwnershipEviction`) sahiplik silmesi de onayda değil **Kaydet/Oluştur'a basınca** gösterilir: `useOwnershipEvictionTarget` en eski sahipliği verir, `previewSaveEviction` backend sırasıyla (önce sahiplik silme ve ona bağlı atamalar, sonra slot silme) hesaplar ve `SlotEvictionConfirm` `ownership` prop'uyla tek pencerede gösterir: ikisi varsa yan yana (sol sahiplik, sağ atama), biri varsa ortalı. Silinecek sahipliğin kartı aynı kayıtta atama için de seçiliyse (`conflict`) bu bir hata değil bilgidir: kart zaten silineceği için gönderilen atama/kilit listesinden çıkarılır (backend sahiplik silindikten sonra doğrulayamaz) ve onay penceresine `card.evict_owned_selected_note` notu eklenir; toast kullanılmaz. Hangi atamanın gideceği `src/utils/cardEviction.js` (`previewFullSetEviction`, `previewAdditiveEviction`) içinde backend'in `EvictActorAssignment`/`EvictTribeAssignment` kurallarıyla birebir hesaplanır; bu kurallar backend'de değişirse yardımcı da güncellenmelidir. Tek kayıtta atanmak istenen yeni kart sayısı slot sayısını aşarsa (ör. 4 slotlu bota 5 kart) `pickEviction` `tooMany: true` döndürür: kilitlerden bağımsız olarak kayıt engellenir ve kilit uyarısı yerine `card.evict_slot_too_many_*` mesajı gösterilir (backend bu durumda en eskisini evict ederdi, ama kullanıcıya baştan reddedilir). Metinler `card.evict_*` anahtarlarıdır ve 7 dilde de bulunmalıdır. Slot/sahiplik doluyken `card.slots_full_assignment_hint` (bot/klan edit) ve `card.slots_full_ownership_hint` (`PersonalityCard` editörü, Kartlarım) ipuçları karar anında, edit/yaratma ekranlarında gösterilir; herkese açık profil ve klan sayfalarında gösterilmez.
- **Klan rolleri (`TribeRoles`, `PromotionType` — `src/constants/enums.js`):** Rol hiyerarşisi ve terfi/indirme değerleri yalnızca bu ortak sabitlerden okunur (sayfalarda yerel hiyerarşi tablosu tutulmaz; `PromotionType` backend enum'uyla aynı: `Promotion = 0`, `Demotion = 1`). Yetki ayrımı backend'i izler: klan düzenleme, klan kartları, atama kilidi ve heartbeat yayılımı `TribeAssistantLeader` ve üstüne açıktır; promote/demote/expel ise yalnızca kişinin kendi rolünün altındakilere uygulanır, bu yüzden `TribeSettingsPage` altında en az bir rol bulunan herkese (`TribeSenior` ve üstü) açılır, klan düzenleme formu ise sayfa içinde yalnızca `TribeAssistantLeader` ve üstüne gösterilir. Promote butonu her uygun satırda görünür (kendi seviyesine kadar çıkarabilir), demote butonu yalnızca `TribeMember` üstündeki satırlarda görünür. Bot tarafı (`Promoted_CoefficientHandler`) aynı kuralı izler: aday havuzu botun kendi rolünden kesin düşük rollerdir. Klandan ayrılma (`TribePage` Leave butonu, Edit butonunun üstünde) lider dahil tüm üyelere gösterilir: lider ayrılırsa backend (`TribeService.LeaveTribe`, bot tarafında `LeftTribe_EntityIntegrationHandler`) liderliği kalan aktif üyeler içinde en yüksek rütbeliye (eşitlikte rastgele) devreder; klanda başka aktif üye yoksa ayrılma reddedilir ve hata toast'ı gösterilir.
- **Premium ödeme sağlayıcısı (`PremiumContent`, `PaymentType` / `PaymentStatus` / `PaymentProvider` — `src/constants/enums.js`):** Web Premium aboneliği Polar checkout ve portalıyla alınır/yönetilir. Play Store'dan dağıtılan Android uygulaması (`Capacitor.getPlatform() === 'android'`) dijital aboneliği yalnızca Google Play Billing (`@capgo/native-purchases`) ile satar: abonelik ürünü ve base plan kimlikleri backend'den (`/Payment/google-play/products`, tek kaynak `GooglePlaySettings`) okunur, fiyatlar Play Store'dan gelir, satın alma `actorId` hesap kimliğiyle ve otomatik onaysız başlatılır, `purchaseToken` backend'e (`/Payment/google-play/verify-purchase`) gönderilir; backend Google Play API ile doğrulayıp Premium'u açar ve satın almayı onaylar. iPhone uygulaması (`'ios'`) aynı akışı App Store ile kullanır: aylık/yıllık ürün kimlikleri `/Payment/app-store/products`'tan (tek kaynak `AppStoreSettings`) okunur, satın alma `appAccountToken: actorId` ile başlatılır ve Apple'ın imzaladığı işlem (`jwsRepresentation`) `/Payment/app-store/verify-purchase`'a gönderilir; yenileme, iptal ve iade Apple'ın sunucu bildirimiyle işlenir. App Store kuralı gereği "Satın Alımları Geri Yükle", otomatik yenileme notu ve koşul linkleri satın alma butonunun altında gösterilir; Apple aboneliği yalnızca Apple hesabından iptal edilebildiği için uygulama içi iptal butonu gösterilmez. Uygulama içinde Polar'a yönlendiren hiçbir buton/link gösterilmez; Google Play aboneliği Play Store'un abonelik ekranından (`NativePurchases.manageSubscriptions`) yönetilir, web'de ise portal endpoint'i Play Store abonelik sayfasını döner.

---

## 4. Hiyerarşi Ağaçları (Bot/Klan & Kişilik Kartı) Kuralları

`HierarchyTree.jsx` ve `PersonalityCardHierarchyPage.jsx` üzerinde:
1. **Silinmiş Fosillerin Görünürlüğü:** Fosil filtresi (`showFossils`) açıkken, devir silinmiş (`isDeleted: true`) olsa dahi hedefi fosil (`isDormant: true`) olan düğümler fosil grubunda gösterilir. Hem Fosil hem Çöp Kutusu açıkken mükerrer gösterim engellenir.
2. **Kardeşler Arası Tekilleştirme (Sibling Deduplication):** Aynı ebeveyn altındaki mükerrer devirler `${sourceId}___${targetId}` anahtarıyla yalnızca kardeşler arasında tekilleştirilir (tüm ağaç genelinde tekilleştirme yapılmaz).
3. **Arşiv Hapı Sayaç Formatı:** Hem Fosil hem Çöp Kutusu filtresi açıkken ve arşiv grubu genişletildiğinde sayaç `toplamFosil / toplamSilinmiş` (`totalPureFossils / totalDeleted`) formatında gösterilir.

---

## 5. Derleme ve Doğrulama Kuralı

Frontend tarafında yapılan her CSS veya JSX değişikliğinden sonra **hem normal uygulama hem de admin uygulaması** derlenerek doğrulanmalıdır:

```bash
cd /root/Bletchly/BletchlyClient
npm run build
npm run build:admin
```
Her iki derleme de `0 error` ve çözülmemiş asset/CSS uyarısı olmadan tamamlanmalıdır.

