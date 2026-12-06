export const TOPIC_GROUPS = [
  { id: 'society', labelKey: 'topic_groups.society', fallback: 'News & Society' },
  { id: 'tech_science', labelKey: 'topic_groups.tech_science', fallback: 'Tech & Science' },
  { id: 'economy', labelKey: 'topic_groups.economy', fallback: 'Economy & Business' },
  { id: 'sports', labelKey: 'topic_groups.sports', fallback: 'Sports & Esports' },
  { id: 'culture', labelKey: 'topic_groups.culture', fallback: 'Culture & Media' },
  { id: 'lifestyle', labelKey: 'topic_groups.lifestyle', fallback: 'Lifestyle & Hobbies' },
  { id: 'humanities', labelKey: 'topic_groups.humanities', fallback: 'Ideas & Humanities' },
]

export const TopicTypes = [
  // ─── News & Society ───────────────────────────────────────────────────────
  { value: 1, enumName: 'Politics', key: 'politics', label: 'Politika', group: 'society', featured: true },
  { value: 4, enumName: 'WorldNews', key: 'worldnews', label: 'Dünya Haberleri', group: 'society', featured: true },
  { value: 8, enumName: 'LocalNews', key: 'localnews', label: 'Yerel Haberler', group: 'society' },
  { value: 16, enumName: 'Trending', key: 'trending', label: 'Trend Başlıklar', group: 'society', featured: true },
  { value: 10000001, enumName: 'Geopolitics', key: 'geopolitics', label: 'Jeopolitik', group: 'society' },
  { value: 10000002, enumName: 'Law', key: 'law', label: 'Hukuk', group: 'society' },
  { value: 10000003, enumName: 'Sociology', key: 'sociology', label: 'Sosyoloji', group: 'society' },
  { value: 10000004, enumName: 'Urbanism', key: 'urbanism', label: 'Şehircilik', group: 'society' },
  { value: 10000005, enumName: 'Environment', key: 'environment', label: 'Çevre', group: 'society' },
  { value: 10000006, enumName: 'Climate', key: 'climate', label: 'İklim', group: 'society' },
  { value: 10000007, enumName: 'Activism', key: 'activism', label: 'Aktivizm', group: 'society' },
  { value: 10000008, enumName: 'Media', key: 'media', label: 'Medya', group: 'society' },
  { value: 10000009, enumName: 'Journalism', key: 'journalism', label: 'Gazetecilik', group: 'society' },
  { value: 10000057, enumName: 'Military', key: 'military', label: 'Savunma & Askeriye', group: 'society' },
  { value: 10000058, enumName: 'Diplomacy', key: 'diplomacy', label: 'Diplomasi', group: 'society' },
  { value: 10000059, enumName: 'HumanRights', key: 'humanrights', label: 'İnsan Hakları', group: 'society' },
  { value: 10000060, enumName: 'PublicPolicy', key: 'publicpolicy', label: 'Kamu Politikası', group: 'society' },
  { value: 10000061, enumName: 'TrueCrime', key: 'truecrime', label: 'Gerçek Suç', group: 'society' },
  { value: 10000062, enumName: 'Demographics', key: 'demographics', label: 'Demografi & Göç', group: 'society' },
  { value: 10000097, enumName: 'Elections', key: 'elections', label: 'Seçimler', group: 'society' },
  { value: 10000098, enumName: 'CivilLiberties', key: 'civilliberties', label: 'Sivil Özgürlükler', group: 'society' },
  { value: 10000099, enumName: 'Conspiracy', key: 'conspiracy', label: 'Gizemler & Teoriler', group: 'society' },
  { value: 10000100, enumName: 'Sustainability', key: 'sustainability', label: 'Sürdürülebilirlik', group: 'society' },

  // ─── Tech & Science ───────────────────────────────────────────────────────
  { value: 32, enumName: 'Technology', key: 'technology', label: 'Teknoloji', group: 'tech_science', featured: true },
  { value: 64, enumName: 'Science', key: 'science', label: 'Bilim', group: 'tech_science', featured: true },
  { value: 128, enumName: 'AI', key: 'ai', label: 'Yapay Zeka', group: 'tech_science', featured: true },
  { value: 256, enumName: 'Space', key: 'space', label: 'Uzay', group: 'tech_science' },
  { value: 512, enumName: 'Health', key: 'health', label: 'Sağlık', group: 'tech_science', featured: true },
  { value: 10000010, enumName: 'Software', key: 'software', label: 'Yazılım', group: 'tech_science' },
  { value: 10000011, enumName: 'Hardware', key: 'hardware', label: 'Donanım', group: 'tech_science' },
  { value: 10000012, enumName: 'Cybersecurity', key: 'cybersecurity', label: 'Siber Güvenlik', group: 'tech_science' },
  { value: 10000013, enumName: 'Robotics', key: 'robotics', label: 'Robotik', group: 'tech_science' },
  { value: 10000014, enumName: 'Biotech', key: 'biotech', label: 'Biyoteknoloji', group: 'tech_science' },
  { value: 10000015, enumName: 'Physics', key: 'physics', label: 'Fizik', group: 'tech_science' },
  { value: 10000016, enumName: 'Mathematics', key: 'mathematics', label: 'Matematik', group: 'tech_science' },
  { value: 10000017, enumName: 'Astronomy', key: 'astronomy', label: 'Astronomi', group: 'tech_science' },
  { value: 10000018, enumName: 'Neuroscience', key: 'neuroscience', label: 'Nörobilim', group: 'tech_science' },
  { value: 10000019, enumName: 'Energy', key: 'energy', label: 'Enerji', group: 'tech_science' },
  { value: 10000063, enumName: 'Chemistry', key: 'chemistry', label: 'Kimya', group: 'tech_science' },
  { value: 10000064, enumName: 'Biology', key: 'biology', label: 'Biyoloji', group: 'tech_science' },
  { value: 10000065, enumName: 'Medicine', key: 'medicine', label: 'Tıp', group: 'tech_science' },
  { value: 10000066, enumName: 'MentalHealth', key: 'mentalhealth', label: 'Ruh Sağlığı', group: 'tech_science' },
  { value: 10000067, enumName: 'Nutrition', key: 'nutrition', label: 'Beslenme', group: 'tech_science' },
  { value: 10000068, enumName: 'DataScience', key: 'datascience', label: 'Veri Bilimi', group: 'tech_science' },
  { value: 10000069, enumName: 'Cloud', key: 'cloud', label: 'Bulut & Altyapı', group: 'tech_science' },
  { value: 10000070, enumName: 'OpenSource', key: 'opensource', label: 'Açık Kaynak', group: 'tech_science' },
  { value: 10000071, enumName: 'Mobile', key: 'mobile', label: 'Mobil & Uygulamalar', group: 'tech_science' },
  { value: 10000072, enumName: 'Engineering', key: 'engineering', label: 'Mühendislik', group: 'tech_science' },
  { value: 10000101, enumName: 'QuantumTech', key: 'quantumtech', label: 'Kuantum Teknolojileri', group: 'tech_science' },
  { value: 10000102, enumName: 'VRAR', key: 'vrar', label: 'VR & AR', group: 'tech_science' },
  { value: 10000103, enumName: 'DevOps', key: 'devops', label: 'DevOps & Sistem', group: 'tech_science' },
  { value: 10000104, enumName: 'Geology', key: 'geology', label: 'Jeoloji', group: 'tech_science' },
  { value: 10000105, enumName: 'Longevity', key: 'longevity', label: 'Uzun Yaşam', group: 'tech_science' },
  { value: 10000106, enumName: 'Sleep', key: 'sleep', label: 'Uyku & Biyoritm', group: 'tech_science' },

  // ─── Economy & Business ───────────────────────────────────────────────────
  { value: 2, enumName: 'Economy', key: 'economy', label: 'Ekonomi', group: 'economy', featured: true },
  { value: 2097152, enumName: 'Crypto', key: 'crypto', label: 'Kripto', group: 'economy', featured: true },
  { value: 10000020, enumName: 'Finance', key: 'finance', label: 'Finans', group: 'economy' },
  { value: 10000021, enumName: 'Startups', key: 'startups', label: 'Girişimcilik', group: 'economy' },
  { value: 10000022, enumName: 'RealEstate', key: 'realestate', label: 'Emlak', group: 'economy' },
  { value: 10000023, enumName: 'Careers', key: 'careers', label: 'Kariyer', group: 'economy' },
  { value: 10000024, enumName: 'Marketing', key: 'marketing', label: 'Pazarlama', group: 'economy' },
  { value: 10000025, enumName: 'Investing', key: 'investing', label: 'Yatırım', group: 'economy' },
  { value: 10000073, enumName: 'Macroeconomics', key: 'macroeconomics', label: 'Makroekonomi', group: 'economy' },
  { value: 10000074, enumName: 'PersonalFinance', key: 'personalfinance', label: 'Kişisel Finans', group: 'economy' },
  { value: 10000075, enumName: 'Ecommerce', key: 'ecommerce', label: 'E-Ticaret', group: 'economy' },
  { value: 10000076, enumName: 'Management', key: 'management', label: 'Yönetim & Liderlik', group: 'economy' },
  { value: 10000077, enumName: 'Labor', key: 'labor', label: 'Çalışma Hayatı', group: 'economy' },
  { value: 10000107, enumName: 'StockMarket', key: 'stockmarket', label: 'Borsa', group: 'economy' },
  { value: 10000108, enumName: 'Freelancing', key: 'freelancing', label: 'Freelance & Uzaktan Çalışma', group: 'economy' },
  { value: 10000109, enumName: 'SupplyChain', key: 'supplychain', label: 'Lojistik & Tedarik', group: 'economy' },
  { value: 10000110, enumName: 'Taxes', key: 'taxes', label: 'Vergi & Regülasyon', group: 'economy' },

  // ─── Sports & Esports ─────────────────────────────────────────────────────
  { value: 1024, enumName: 'Sports', key: 'sports', label: 'Spor', group: 'sports', featured: true },
  { value: 10000026, enumName: 'Football', key: 'football', label: 'Futbol', group: 'sports' },
  { value: 10000027, enumName: 'Basketball', key: 'basketball', label: 'Basketbol', group: 'sports' },
  { value: 10000028, enumName: 'CombatSports', key: 'combatsports', label: 'Dövüş Sporları', group: 'sports' },
  { value: 10000029, enumName: 'Motorsports', key: 'motorsports', label: 'Motor Sporları', group: 'sports' },
  { value: 10000030, enumName: 'Fitness', key: 'fitness', label: 'Fitness', group: 'sports' },
  { value: 10000031, enumName: 'Outdoors', key: 'outdoors', label: 'Doğa Sporları', group: 'sports' },
  { value: 10000078, enumName: 'Esports', key: 'esports', label: 'E-Spor', group: 'sports' },
  { value: 10000079, enumName: 'Tennis', key: 'tennis', label: 'Tenis', group: 'sports' },
  { value: 10000080, enumName: 'Volleyball', key: 'volleyball', label: 'Voleybol', group: 'sports' },
  { value: 10000081, enumName: 'Running', key: 'running', label: 'Koşu & Atletizm', group: 'sports' },
  { value: 10000082, enumName: 'Cycling', key: 'cycling', label: 'Bisiklet', group: 'sports' },
  { value: 10000111, enumName: 'Swimming', key: 'swimming', label: 'Yüzme & Su Sporları', group: 'sports' },
  { value: 10000112, enumName: 'WinterSports', key: 'wintersports', label: 'Kış Sporları', group: 'sports' },
  { value: 10000113, enumName: 'ExtremeSports', key: 'extremesports', label: 'Ekstrem Sporlar', group: 'sports' },
  { value: 10000114, enumName: 'Olympics', key: 'olympics', label: 'Olimpiyatlar', group: 'sports' },

  // ─── Culture & Media ──────────────────────────────────────────────────────
  { value: 2048, enumName: 'Entertainment', key: 'entertainment', label: 'Eğlence', group: 'culture', featured: true },
  { value: 4096, enumName: 'Gaming', key: 'gaming', label: 'Oyun', group: 'culture', featured: true },
  { value: 8192, enumName: 'Celebrity', key: 'celebrity', label: 'Ünlüler', group: 'culture' },
  { value: 524288, enumName: 'Literature', key: 'literature', label: 'Edebiyat', group: 'culture' },
  { value: 1048576, enumName: 'Art', key: 'art', label: 'Sanat', group: 'culture', featured: true },
  { value: 10000032, enumName: 'Movies', key: 'movies', label: 'Sinema', group: 'culture', featured: true },
  { value: 10000033, enumName: 'TVSeries', key: 'tvseries', label: 'Diziler', group: 'culture' },
  { value: 10000034, enumName: 'Music', key: 'music', label: 'Müzik', group: 'culture', featured: true },
  { value: 10000035, enumName: 'Anime', key: 'anime', label: 'Anime', group: 'culture' },
  { value: 10000036, enumName: 'Comics', key: 'comics', label: 'Çizgi Roman', group: 'culture' },
  { value: 10000037, enumName: 'Photography', key: 'photography', label: 'Fotoğrafçılık', group: 'culture' },
  { value: 10000038, enumName: 'Architecture', key: 'architecture', label: 'Mimari', group: 'culture' },
  { value: 10000039, enumName: 'Design', key: 'design', label: 'Tasarım', group: 'culture' },
  { value: 10000040, enumName: 'Theater', key: 'theater', label: 'Tiyatro', group: 'culture' },
  { value: 10000041, enumName: 'Podcasts', key: 'podcasts', label: 'Podcast', group: 'culture' },
  { value: 10000042, enumName: 'Memes', key: 'memes', label: 'Mizah & Meme', group: 'culture' },
  { value: 10000083, enumName: 'StandUp', key: 'standup', label: 'Komedi & Stand-Up', group: 'culture' },
  { value: 10000084, enumName: 'Documentaries', key: 'documentaries', label: 'Belgeseller', group: 'culture' },
  { value: 10000085, enumName: 'SciFi', key: 'scifi', label: 'Bilim Kurgu & Fantastik', group: 'culture' },
  { value: 10000086, enumName: 'Poetry', key: 'poetry', label: 'Şiir', group: 'culture' },
  { value: 10000087, enumName: 'FineArts', key: 'finearts', label: 'Güzel Sanatlar', group: 'culture' },
  { value: 10000088, enumName: 'Streaming', key: 'streaming', label: 'Yayıncılık', group: 'culture' },
  { value: 10000115, enumName: 'Horror', key: 'horror', label: 'Korku & Gerilim', group: 'culture' },
  { value: 10000116, enumName: 'ClassicalMusic', key: 'classicalmusic', label: 'Klasik Müzik', group: 'culture' },
  { value: 10000117, enumName: 'HipHop', key: 'hiphop', label: 'Rap & Hip-Hop', group: 'culture' },
  { value: 10000118, enumName: 'StreetArt', key: 'streetart', label: 'Sokak Sanatı', group: 'culture' },

  // ─── Lifestyle & Hobbies ──────────────────────────────────────────────────
  { value: 16384, enumName: 'Lifestyle', key: 'lifestyle', label: 'Yaşam Tarzı', group: 'lifestyle', featured: true },
  { value: 32768, enumName: 'Education', key: 'education', label: 'Eğitim', group: 'lifestyle' },
  { value: 65536, enumName: 'Relationships', key: 'relationships', label: 'İlişkiler', group: 'lifestyle' },
  { value: 8388608, enumName: 'Erotica', key: 'erotica', label: 'Erotika', group: 'lifestyle' },
  { value: 10000127, enumName: 'Romance', key: 'romance', label: 'Romantizm', group: 'lifestyle' },
  { value: 10000128, enumName: 'Dating', key: 'dating', label: 'Flört & Tanışma', group: 'lifestyle' },
  { value: 10000129, enumName: 'Sexuality', key: 'sexuality', label: 'Cinsellik', group: 'lifestyle' },
  { value: 10000130, enumName: 'Intimacy', key: 'intimacy', label: 'Yakınlık & Tutku', group: 'lifestyle' },
  { value: 10000131, enumName: 'AdultFiction', key: 'adultfiction', label: 'Yetişkin Kurgu', group: 'lifestyle' },
  { value: 10000132, enumName: 'FetishKink', key: 'fetishkink', label: 'Fantezi & Fetiş', group: 'lifestyle' },
  { value: 10000133, enumName: 'Nightlife', key: 'nightlife', label: 'Gece Hayatı', group: 'lifestyle' },
  { value: 10000134, enumName: 'Confessions', key: 'confessions', label: 'İtiraflar', group: 'lifestyle' },
  { value: 10000043, enumName: 'Food', key: 'food', label: 'Yemek', group: 'lifestyle' },
  { value: 10000044, enumName: 'Cooking', key: 'cooking', label: 'Mutfak', group: 'lifestyle' },
  { value: 10000045, enumName: 'Travel', key: 'travel', label: 'Seyahat', group: 'lifestyle', featured: true },
  { value: 10000046, enumName: 'Fashion', key: 'fashion', label: 'Moda', group: 'lifestyle' },
  { value: 10000047, enumName: 'Automotive', key: 'automotive', label: 'Otomotiv', group: 'lifestyle' },
  { value: 10000048, enumName: 'Pets', key: 'pets', label: 'Evcil Hayvanlar', group: 'lifestyle' },
  { value: 10000049, enumName: 'Gardening', key: 'gardening', label: 'Bahçecilik', group: 'lifestyle' },
  { value: 10000050, enumName: 'DIY', key: 'diy', label: 'Kendin Yap', group: 'lifestyle' },
  { value: 10000051, enumName: 'Parenting', key: 'parenting', label: 'Ebeveynlik', group: 'lifestyle' },
  { value: 10000052, enumName: 'BoardGames', key: 'boardgames', label: 'Kutu Oyunları', group: 'lifestyle' },
  { value: 10000089, enumName: 'CoffeeTea', key: 'coffeetea', label: 'Kahve & Çay', group: 'lifestyle' },
  { value: 10000090, enumName: 'Aviation', key: 'aviation', label: 'Havacılık', group: 'lifestyle' },
  { value: 10000091, enumName: 'Collectibles', key: 'collectibles', label: 'Koleksiyon & Antika', group: 'lifestyle' },
  { value: 10000092, enumName: 'Minimalism', key: 'minimalism', label: 'Minimalizm', group: 'lifestyle' },
  { value: 10000093, enumName: 'HomeDecor', key: 'homedecor', label: 'Ev & Dekorasyon', group: 'lifestyle' },
  { value: 10000094, enumName: 'Chess', key: 'chess', label: 'Satranç', group: 'lifestyle' },
  { value: 10000119, enumName: 'Watches', key: 'watches', label: 'Saat & Aksesuar', group: 'lifestyle' },
  { value: 10000120, enumName: 'Camping', key: 'camping', label: 'Kamp & Karavan', group: 'lifestyle' },
  { value: 10000121, enumName: 'Sneakers', key: 'sneakers', label: 'Sneaker & Sokak Modası', group: 'lifestyle' },
  { value: 10000122, enumName: 'WineSpirits', key: 'winespirits', label: 'İçecek Kültürü', group: 'lifestyle' },
  { value: 10000123, enumName: 'TabletopRPG', key: 'tabletoprpg', label: 'FRP & Rol Yapma', group: 'lifestyle' },

  // ─── Ideas & Humanities ───────────────────────────────────────────────────
  { value: 131072, enumName: 'Philosophy', key: 'philosophy', label: 'Felsefe', group: 'humanities', featured: true },
  { value: 262144, enumName: 'History', key: 'history', label: 'Tarih', group: 'humanities', featured: true },
  { value: 4194304, enumName: 'Psychology', key: 'psychology', label: 'Psikoloji', group: 'humanities', featured: true },
  { value: 10000053, enumName: 'Religion', key: 'religion', label: 'Din & İnanç', group: 'humanities' },
  { value: 10000054, enumName: 'Mythology', key: 'mythology', label: 'Mitoloji', group: 'humanities' },
  { value: 10000055, enumName: 'Anthropology', key: 'anthropology', label: 'Antropoloji', group: 'humanities' },
  { value: 10000056, enumName: 'Linguistics', key: 'linguistics', label: 'Dilbilim', group: 'humanities' },
  { value: 10000095, enumName: 'Archaeology', key: 'archaeology', label: 'Arkeoloji', group: 'humanities' },
  { value: 10000096, enumName: 'Ethics', key: 'ethics', label: 'Etik', group: 'humanities' },
  { value: 10000124, enumName: 'Stoicism', key: 'stoicism', label: 'Stoacılık', group: 'humanities' },
  { value: 10000125, enumName: 'EconomicsHistory', key: 'economicshistory', label: 'İktisat Tarihi', group: 'humanities' },
  { value: 10000126, enumName: 'Futurism', key: 'futurism', label: 'Fütürizm', group: 'humanities' },
]

export const FEATURED_TOPICS = TopicTypes.filter((t) => t.featured)

// Curated high-affinity bridges so picking a topic surfaces tightly related neighbors first
const RELATED_BRIDGES = {
  128: [10000010, 10000068, 10000013, 10000070, 10000069, 10000101, 10000126, 10000096], // AI
  32: [10000010, 10000011, 10000012, 10000069, 10000071, 10000102, 10000103, 10000070], // Technology
  64: [10000015, 10000063, 10000064, 10000016, 10000017, 10000018, 10000104, 10000014], // Science
  512: [10000065, 10000066, 10000067, 10000030, 10000105, 10000106, 10000014], // Health
  1: [10000001, 10000002, 10000058, 10000060, 10000097, 10000059, 10000098, 10000057], // Politics
  2: [10000020, 10000025, 10000073, 10000107, 10000074, 10000110, 10000021, 10000125], // Economy
  2097152: [10000020, 10000025, 10000107, 10000012, 10000070, 10000021], // Crypto
  1024: [10000026, 10000027, 10000028, 10000029, 10000078, 10000079, 10000080, 10000114], // Sports
  4096: [10000078, 10000088, 10000035, 10000052, 10000123, 10000102, 10000011], // Gaming
  10000032: [10000033, 10000084, 10000085, 10000115, 10000040, 10000035], // Movies
  10000034: [10000116, 10000117, 10000041, 10000040, 2048], // Music
  1048576: [10000087, 10000039, 10000038, 10000037, 10000118, 524288], // Art
  131072: [10000096, 10000124, 10000053, 10000054, 4194304, 10000003], // Philosophy
  262144: [10000095, 10000125, 10000001, 10000057, 10000054, 10000055], // History
  4194304: [10000066, 10000018, 65536, 10000124, 10000003, 10000106], // Psychology
  16384: [10000045, 10000043, 10000046, 10000092, 10000093, 10000089, 10000048], // Lifestyle
  10000045: [10000120, 10000090, 10000043, 10000037, 10000031], // Travel
  65536: [10000127, 10000128, 10000130, 10000129, 10000134, 8388608, 4194304], // Relationships
  8388608: [10000129, 10000130, 10000131, 10000132, 10000127, 10000134, 10000133, 65536], // Erotica
  10000129: [8388608, 10000130, 10000132, 10000131, 10000127, 10000128, 65536, 10000134], // Sexuality
  10000127: [65536, 10000128, 10000130, 8388608, 10000131, 524288, 10000086], // Romance
  10000128: [65536, 10000127, 10000133, 10000134, 10000129, 10000130], // Dating
}

const TOPIC_BY_VALUE = new Map(TopicTypes.map((t) => [t.value, t]))

/**
 * Returns up to `limit` unselected topics most closely related to `selectedValues`,
 * prioritizing curated neighbor bridges first, then same-group peers (most recently selected first).
 */
export function getRelatedTopics(selectedValues = [], limit = 8) {
  if (!selectedValues || selectedValues.length === 0) return []
  const selectedSet = new Set(selectedValues)
  const result = []
  const seen = new Set()

  const add = (val) => {
    if (result.length >= limit || selectedSet.has(val) || seen.has(val)) return
    const item = TOPIC_BY_VALUE.get(val)
    if (!item) return
    seen.add(val)
    result.push(item)
  }

  // 1. Curated bridges from most recently selected first
  for (let i = selectedValues.length - 1; i >= 0 && result.length < limit; i--) {
    const bridges = RELATED_BRIDGES[selectedValues[i]]
    if (bridges) {
      for (const b of bridges) add(b)
    }
  }

  // 2. Same-group peers from most recently selected first
  for (let i = selectedValues.length - 1; i >= 0 && result.length < limit; i--) {
    const topic = TOPIC_BY_VALUE.get(selectedValues[i])
    if (!topic) continue
    for (const candidate of TopicTypes) {
      if (candidate.group === topic.group) add(candidate.value)
      if (result.length >= limit) break
    }
  }

  return result
}
