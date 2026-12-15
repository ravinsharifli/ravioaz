// seo-categories.mjs
// Kateqoriya SEO mətnlərinin (başlıq, təsvir, H1) TƏK mənbəyi. Yeni kateqoriya üçün
// əl ilə yazılmış mətn istəyirsənsə, yalnız bu faylı redaktə et.
// Bunu oxuyanlar: inject-seo.mjs (build zamanı prerender) və lib/categorySeo.ts (brauzer).
// (generate-sitemap.mjs bunu işlətmir — sitemap kateqoriyaları birbaşa Sanity-dən götürür.)

export const CATEGORY_PAGES = [
  {
    slug: 'qolbaqlar',
    title: 'Ad Yazılı Qolbaq — Lazer Yazılı Fərdi Qolbaqlar | Ravio',
    desc: 'Ad yazılı qolbaq sifarişi: ad, tarix, mesaj və ya koordinat lazerlə yazılır. Bütün Azərbaycana ödənişsiz çatdırılma, 1–3 iş günündə hazır.',
    h1: 'Ad Yazılı Qolbaqlar — Lazer Yazılı',
    intro: "Ravio-da fərdi yazılı qolbaqlar müxtəlif üslub və görünüşdə təqdim olunur. Seçdiyiniz modelin mövcud rəng və variantlarını məhsul səhifəsində müqayisə edə bilərsiniz. Uyğun məhsullarda ad, tarix, qısa mesaj və ya sizin üçün mənalı koordinat lazerlə həkk olunur. Qolbaq seçərkən hədiyyə alacağınız şəxsin gündəlik tərzini, rəng seçimini və yazının uzunluğunu nəzərə alın. Sifariş zamanı yazılacaq mətni daxil edin, şrift seçimini edin və məhsulu səbətə əlavə edin.",
  },
  {
    slug: 'boyunbagilar',
    title: 'Lazer Yazılı Boyunbağılar — Fərdi Hədiyyə | Ravio',
    desc: 'Ad, tarix və ya şəxsi mesajla fərdiləşdirilmiş lazer yazılı boyunbağılar. Bütün Azərbaycana ödənişsiz çatdırılma, 1–3 iş günündə hazır.',
    h1: 'Lazer Yazılı Boyunbağılar',
    intro: "Fərdi boyunbağı kolleksiyasında polad modellər, açılan madalyonlar və foto yerləşdirmək üçün nəzərdə tutulan seçimlər var. Məhsuldan asılı olaraq üzərinə ad, tarix, hərf və ya qısa şəxsi mesaj əlavə etmək mümkündür. Seçim etməzdən əvvəl hər məhsulun təsvirini, materialını və şəkillərini yoxlayın; foto yerləşdirmə imkanı yalnız uyğun modeldə mövcuddur. Boyunbağı ad günü, yubiley və yaxın insana xatirə hədiyyəsi kimi seçilə bilər.",
  },
  {
    slug: 'tesbehler',
    title: 'Fərdi Qravürlü Təsbehlər | Ravio',
    desc: 'Lazer qravürlü fərdi təsbehlər — əqiq, hematit, riyolit daşlar. Azərbaycanın hər şəhərinə ödənişsiz çatdırılma.',
    h1: 'Fərdi Qravürlü Təsbehlər',
    intro: "Ravio təsbeh kolleksiyasında müxtəlif daş və görünüşlərə malik modellər yer alır. Məhsul səhifəsində hər modelin materialı, təsviri və mövcud variantları göstərilir. Seçim edərkən daşın görünüşünə, rəng tonuna və istifadəçinin zövqünə diqqət edin. Uyğun modellərdə fərdi yazı və ya qravür sifarişi verilə bilər; bunun mümkünlüyünü konkret məhsulun sifariş bölməsində yoxlayın. Təsbeh şəxsi istifadə, xatirə və mənəvi dəyəri olan hədiyyə üçün nəzərdən keçirilə bilər.",
  },
  {
    slug: 'avto-aksessuarlar',
    title: 'Avtomobil üçün Fərdi Hədiyyələr | Ravio',
    desc: 'Şəxsi yazılı lipa nömrə və digər avtomobil aksesuarları. Sürücüyə original hədiyyə, bütün Azərbaycana ödənişsiz çatdırılma.',
    h1: 'Avtomobil üçün Fərdi Hədiyyələr',
    intro2: "Kolleksiyaya avtomobil üçün lipa nömrə, asılqan, maşın ətri və hərfli bəzəklər daxildir. Hədiyyə alacağınız şəxsin avtomobilində istifadə edəcəyi aksessuarı seçin və sifarişdə nömrə, ad və digər simvolları səhvsiz yazın. Ölçü və uyğunluq barədə məlumatı konkret məhsul səhifəsində yoxlayın.",
    intro: "Avtomobil aksesuarları bölməsində sürücülər üçün fərdi yazı ilə hazırlana bilən məhsullar təqdim olunur. Lipa nömrə və digər aksesuarların üzərində ad, avtomobil nömrəsi, loqo və ya qısa mətn kimi məlumatlar sifarişə uyğun yerləşdirilə bilər. Məhsulun ölçüsünü, formasını və fərdiləşdirmə imkanlarını onun ayrıca səhifəsində yoxlayın. Sifariş zamanı yazılacaq məlumatı dəqiq daxil etmək, xüsusilə avtomobil nömrəsi və adlarda, vacibdir.",
  },
  {
    slug: 'dest-hediyyeler',
    title: 'Hədiyyə Dəstləri — Fərdi Qablaşdırma | Ravio',
    desc: 'Bir neçə məhsulu özündə birləşdirən hazır hədiyyə dəstləri. Ad günü, toy, korporativ hədiyyə üçün ideal seçim.',
    h1: 'Hədiyyə Dəstləri',
    intro: "Hədiyyə dəstləri bir neçə uyğun məhsulu vahid seçimdə birləşdirir. Kişilər üçün pulqabı, alışqan, brelok və digər aksesuarların daxil olduğu dəstlər məhsuldan asılı olaraq fərqli tərkibdə ola bilər. Dəstin tərkibini, variantlarını və fərdiləşdirmə imkanlarını sifariş etməzdən əvvəl məhsul səhifəsində nəzərdən keçirin. Lazer yazı üçün ad və ya qısa mesaj seçərkən dəstdə hansı əşyanın üzərinə yazı istədiyinizi sifariş qeydlərində aydın göstərin.",
  },
  {
    slug: 'saatlar',
    title: 'Fərdi Yazılı Saatlar — Hədiyyəlik | Ravio',
    desc: 'Arxa hissəsi şəxsi mesajla qravürlənmiş saatlar. Sevdiyin insana zamanla qalan hədiyyə.',
    h1: 'Fərdi Yazılı Saatlar',
    intro2: "Saat seçərkən siferblatın dizaynına, qayışın görünüşünə və məhsul səhifəsindəki model məlumatlarına baxın. Fərdi qravür yalnız bu imkan göstərilən modellərdə sifariş edilə bilər. Arxa hissəyə yazılacaq mətn qısa və aydın olduqda şəxsi xatirə kimi daha rahat oxunur.",
    intro: "Fərdi yazılı saatlar klassik aksessuarı şəxsi xatirəyə çevirmək istəyənlər üçün seçimdir. Kolleksiyadakı modellər görünüş və variantlarına görə fərqlənə bilər; məhsul səhifəsində şəkilləri və mövcud seçimləri müqayisə edin. Lazer yazı imkanı olan saatlarda arxa hissəyə ad, tarix və ya qısa mesaj əlavə etmək olar. Hədiyyə seçərkən saatın dizaynını alıcının gündəlik geyim tərzinə uyğunlaşdırın və yazılacaq mətni sifariş zamanı dəqiq qeyd edin.",
  },
  {
    slug: 'pulqabi',
    title: 'Fərdi Yazılı Pulqabı — Dəri Hədiyyə | Ravio',
    desc: 'Ad və ya mesajla qravürlənmiş dəri pulqabılar. Kişilərə praktik və şəxsi hədiyyə seçimi.',
    h1: 'Fərdi Yazılı Pulqabı',
    intro2: "Kompakt cüzdan və klassik pulqabı modelləri ölçü və bölmə quruluşuna görə fərqlənir. Alıcının gündəlik istifadə vərdişinə uyğun modeli seçin, sonra məhsul səhifəsindəki rəng və material məlumatlarını yoxlayın. Lazer yazı üçün ad və ya inisial kimi qısa mətnlər münasib seçimdir.",
    intro: "Fərdi yazılı pulqabılar gündəlik istifadə üçün praktik hədiyyə seçimidir. Məhsulun təsvirində material, görünüş və varsa dəst tərkibi barədə məlumatı yoxlayın. Uyğun modellərdə ad, baş hərf və ya qısa mesaj lazerlə həkk oluna bilər. Kişilər üçün hədiyyə seçərkən pulqabının rəngini və dizaynını alıcının zövqünə uyğunlaşdırın. Sifariş zamanı yazının dəqiq mətnini və hansı hissədə yerləşdirilməsini istədiyinizi əlavə qeyddə bildirin.",
  },
  {
    slug: 'breloklar',
    title: 'Lazer Yazılı Breloklar — Fərdi Hədiyyə | Ravio',
    desc: 'Açar üçün şəxsi yazılı metal və dəri breloklar. Kiçik, sərfəli və hər gün istifadə olunan hədiyyə.',
    h1: 'Lazer Yazılı Breloklar',
    intro2: "Brelok seçərkən açar dəstinə uyğun ölçü və formaya, materiala və dizayna diqqət edin. Yazı sahəsi kiçik olduğuna görə bir ad, baş hərf, tarix və ya qısa söz seçmək daha məqsədəuyğundur. Hər modelin fərdiləşdirmə imkanı məhsul səhifəsində göstərilir.",
    intro: "Lazer yazılı breloklar kiçik ölçülü, gündəlik istifadə olunan və şəxsi məna daşıyan hədiyyədir. Kolleksiyada məhsuldan asılı olaraq metal və digər materiallardan hazırlanmış modellər ola bilər. Ad, baş hərf, tarix və ya qısa söz breloku fərdiləşdirmək üçün uyğun seçimdir. Məhsulun formasını, rəngini və materialını şəkillərdən yoxlayın. Sifariş zamanı yazılacaq mətni daxil edin və simvolların düzgün yazıldığına əmin olun.",
  },
  {
    slug: 'alisqanlar',
    title: 'Fərdi Yazılı Alışqanlar — Hədiyyəlik | Ravio',
    desc: 'Ad və ya mesajla qravürlənmiş metal alışqanlar. Kişilərə unudulmaz, praktik hədiyyə.',
    h1: 'Fərdi Yazılı Alışqanlar',
    intro2: "Kolleksiyada USB plazma, elektrik və klassik mexanizmli modellər mövcuddur. Seçim zamanı alışqanın xarici görünüşünü, mexanizmini və üzərində yazı üçün ayrılmış sahəni məhsul şəkillərindən yoxlayın. Yazı qısa olduqda həm oxunaqlı, həm də vizual baxımdan səliqəli yerləşir.",
    intro: "Fərdi yazılı alışqanlar üzərinə ad və ya qısa mesaj əlavə etməklə şəxsi hədiyyəyə çevrilə bilər. Modellər forma, rəng və mexanizm baxımından fərqləndiyi üçün sifarişdən əvvəl konkret məhsulun təsvirini və şəkillərini yoxlayın. Lazer yazı üçün qısa mətn seçmək məhsulun səthində daha səliqəli yerləşməyə kömək edir. Sifariş zamanı yazılacaq mətni dəqiq daxil edin və seçdiyiniz variantın stok vəziyyətinə diqqət yetirin.",
  },
  {
    slug: 'geyim',
    title: 'Fərdi Dizaynlı Geyim — Hoodie, Köynək | Ravio',
    desc: 'Şəxsi yazı və dizaynla hazırlanan hoodie və köynəklər. Özünə görə hədiyyə.',
    h1: 'Fərdi Dizaynlı Geyim',
    intro2: "Hoodie və köynək seçərkən ölçü cədvəlinə, rəngə və məhsulun təsvirində göstərilən parçaya diqqət edin. Dizaynın üzərində görünməsini istədiyiniz yeri və yazının dəqiq mətnini sifariş qeydlərində bildirin. Ölçü və rəng variantları hər model üçün ayrıca göstərilir.",
    intro: "Fərdi dizaynlı geyim bölməsində şəxsi yazı və dizaynla hazırlanmış hoodie və köynək modelləri yer alır. Məhsul səhifəsində rəng, ölçü və mövcud variantlar barədə göstərilən məlumatları yoxlayın. Dizayn üçün ad, baş hərf, simvol və ya qısa mətn seçə bilərsiniz; çap imkanları konkret məhsulun təsvirində göstərilir. Sifariş etməzdən əvvəl uyğun variantı seçin və yazı və ya dizaynla bağlı istəyinizi sifariş qeydlərində aydın ifadə edin.",
  },
  {
    slug: 'foto-cerciveler',
    title: 'Fərdi Foto Çərçivələr — Hədiyyəlik | Ravio',
    desc: 'Şəkil və yazı ilə fərdiləşdirilmiş divar çərçivələri, A4/A5/A6 ölçülərində. Ev üçün isti hədiyyə.',
    h1: 'Fərdi Foto Çərçivələr',
    intro2: "Məhsul səhifəsində göstərilən ölçülərdən — A4, A5 və A6 — uyğun olanını seçin. Çərçivəyə yerləşdiriləcək fotonun aydın, keyfiyyətli və düzgün istiqamətdə olmasına diqqət edin. Şəkil və əlavə yazı ilə bağlı tələbləri sifariş zamanı qeyd edin; fərdiləşdirmə imkanları konkret modelə görə dəyişə bilər.",
    intro: "Fərdi foto çərçivələr şəxsi şəkli və xatirəni hədiyyəyə çevirmək üçün nəzərdə tutulub. Kolleksiyadakı modellərin ölçüsü, forması və foto yerləşdirmə xüsusiyyətləri fərqli ola bilər; bu məlumatları hər məhsulun təsvirində yoxlayın. Uyğun seçimlərdə şəkil və əlavə yazı ilə fərdiləşdirmə mümkündür. Hədiyyə hazırlayarkən istifadə olunacaq fotonun keyfiyyətli və düzgün kadrlandığından əmin olun, sifariş zamanı əlavə qeydləri dəqiq yazın.",
  },
  {
    slug: 'diger-hediyyeler',
    title: 'Digər Fərdi Hədiyyələr | Ravio',
    desc: 'Fincan, güzgü, qələm dəsti və digər fərdi yazılı kiçik hədiyyələr. Hər zövqə uyğun seçim.',
    h1: 'Digər Hədiyyələr',
    intro2: "Bu kateqoriyada fincan, güzgü, məzun lenti və qələm dəsti kimi fərqli istifadə məqsədləri olan məhsullar yerləşir. Hədiyyə seçərkən alıcının gündəlik ehtiyacını və maraqlarını nəzərə alın. Məhsulun üzərinə yazı əlavə etmək imkanı varsa, sifariş bölməsində bu seçimi və mətninizi qeyd edin.",
    intro: "Bu bölmədə əsas kateqoriyalara daxil olmayan müxtəlif fərdi hədiyyə məhsulları toplanır. Burada fincan, güzgü, qələm dəsti və digər kiçik hədiyyə seçimləri ola bilər; mövcud çeşid məhsul siyahısında göstərilir. Hər məhsulun materialını, ölçüsünü, variantlarını və üzərinə yazı əlavə etmək imkanını ayrıca səhifədə yoxlayın. Hədiyyəni seçərkən alıcının maraqlarını və məhsulun gündəlik istifadəyə uyğunluğunu nəzərə alın.",
  },
];
