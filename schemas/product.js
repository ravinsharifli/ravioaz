import { makeSlugify } from './slugify'
import { VariantPricingInput } from './pricing/VariantPricingInput'

export default {
  name: 'product',
  title: 'Məhsul',
  type: 'document',
  fields: [
    {
      name: 'name',
      title: 'Məhsulun Adı',
      type: 'string',
      validation: Rule => Rule.required()
    },
    {
      name: 'slug',
      title: '🔗 URL (slug)',
      type: 'slug',
      description: 'Məhsulun saytdakı linki. "Generate" düyməsinə bas — avtomatik yaranır.',
      options: {
        source: 'name',
        maxLength: 96,
        slugify: makeSlugify(96),
      },
      validation: Rule => Rule.required(),
    },
    {
      name: 'category',
      title: 'Kateqoriya',
      type: 'reference',
      to: [{type: 'category'}],
    },
    {
      name: 'audienceCategories',
      title: '🎯 Kimə aiddir?',
      type: 'array',
      of: [{ type: 'reference', to: [{ type: 'audienceCategory' }] }],
      description:
        'Bu məhsul "Kimə alırsan?" menyusundakı hansı bölmə(lər)də görünsün? ' +
        'Bir məhsul birdən çox bölməyə aid ola bilər (məs. həm "Qadınlar üçün", həm "Sevgililər üçün cüt hədiyyə"). ' +
        'Heç biri seçilməyibsə, məhsul "Kimə alırsan?" səhifələrində görünməyəcək — amma kateqoriyalarda olduğu kimi qalacaq.',
    },
    {
      name: 'description',
      title: 'Məhsul haqqında',
      type: 'text',
    },
    {
      name: 'nameEn',
      title: '🇬🇧 Name (English)',
      type: 'string',
      fieldset: 'english',
      description: 'İngilis versiyasında (ravio.az/en) göstərilir. Boş qalarsa, Azərbaycanca ad göstərilir.',
    },
    {
      name: 'descriptionEn',
      title: '🇬🇧 Description (English)',
      type: 'text',
      fieldset: 'english',
      description: 'İngilis versiyasında (ravio.az/en) göstərilir. Boş qalarsa, Azərbaycanca təsvir göstərilir.',
    },

    // 🔍 SEO — doldurmasan da sayt işləyir, avtomatik yaranır
    {
      name: 'seoTitle',
      title: '🔍 Qısa başlıq (Google-da görünən)',
      type: 'string',
      fieldset: 'seo',
      description: 'Google axtarış nəticəsində görünən başlıq. Boş saxlasan, məhsulun adı işlənir. 50-60 hərf ideal (məs: "Polad Qolbaq – Qəpik Model, Lazer Yazılı").',
      validation: Rule => Rule.max(70).warning('60 hərfdən uzun olsa Google-da kəsilə bilər'),
    },
    {
      name: 'seoDescription',
      title: '🔍 Qısa təsvir (başlığın altında)',
      type: 'text',
      rows: 2,
      fieldset: 'seo',
      description: 'Boş saxlasan, "Məhsul haqqında" mətnindən avtomatik yaranır. 150-160 hərf ideal.',
      validation: Rule => Rule.max(200),
    },
    {
      name: 'h1Override',
      title: '📝 Uzun başlıq (səhifədə böyük başlıq)',
      type: 'string',
      fieldset: 'seo',
      description: 'Saytda şəklin yanında böyük başlıq kimi görünür. Boş saxlasan, yuxarıdakı "Məhsulun Adı" işlənir.',
    },
    {
      name: 'material',
      title: '🧱 Material',
      type: 'string',
      fieldset: 'seo',
      description: 'Məs: Paslanmayan Polad, 925 Gümüş. Google-a məhsulun nədən olduğunu bildirir.',
    },
    {
      name: 'giftOccasion',
      title: '🎁 Hədiyyə növü',
      type: 'array',
      fieldset: 'seo',
      of: [{ type: 'string' }],
      options: {
        list: [
          { title: 'Ad günü', value: 'Ad günü' },
          { title: 'Sevgililər günü', value: 'Sevgililər günü' },
          { title: 'Toy', value: 'Toy' },
          { title: 'Məzuniyyət', value: 'Məzuniyyət' },
          { title: 'Korporativ', value: 'Korporativ' },
          { title: '8 Mart', value: '8 Mart' },
          { title: 'Yeni il', value: 'Yeni il' },
        ],
      },
      description: 'Bu məhsul hansı hədiyyə günləri üçün uyğundur? Bir neçəsini seçə bilərsən.',
    },

    // 🎨 VARİANTLAR
    {
      name: 'variants',
      title: '🎨 Variantlar (Model + Rəng + Şəkillər)',
      type: 'array',
      description: 'Hər variant üçün model, rəng, 1-3 şəkil, qiymət və stok (aç/bağla) daxil edin.',
      validation: Rule => Rule.min(1).max(10).required(),
      of: [
        {
          type: 'object',
          components: { input: VariantPricingInput },
          fields: [
            {
              name: 'modelName',
              title: 'Model adı (məcburi deyil)',
              type: 'string',
            },
            {
              name: 'colorName',
              title: '🎨 Rəng',
              description: 'Siyahıdan seç — dairə rəngi özü avtomatik təyin olunur, ayrıca hex seçməyə ehtiyac yoxdur. Siyahıda olmayan rəng lazımdırsa mənə yaz, siyahıya əlavə edim.',
              type: 'string',
              options: {
                list: [
                  { title: 'Qara', value: 'Qara' },
                  { title: 'Ağ', value: 'Ağ' },
                  { title: 'Gümüşü', value: 'Gümüşü' },
                  { title: 'Qızılı', value: 'Qızılı' },
                  { title: 'Qırmızı', value: 'Qırmızı' },
                  { title: 'Mavi', value: 'Mavi' },
                  { title: 'Sarı', value: 'Sarı' },
                  { title: 'Çəhrayı', value: 'Çəhrayı' },
                  { title: 'Bənövşəyi', value: 'Bənövşəyi' },
                  { title: 'Yaşıl', value: 'Yaşıl' },
                  { title: 'Göy (Milyoner)', value: 'Göy (Milyoner)' },
                  { title: 'Qara - Qızılı', value: 'Qara - Qızılı' },
                  { title: 'Ağ - Qızılı', value: 'Ağ - Qızılı' },
                  { title: 'Ağ - Qara', value: 'Ağ - Qara' },
                  { title: 'Qızılı - Qəhvəyi', value: 'Qızılı - Qəhvəyi' },
                  { title: 'Gümüş', value: 'Gümüş' },
                  { title: 'Qara mat', value: 'Qara mat' },
                  { title: 'Qara parlaq', value: 'Qara parlaq' },
                  { title: 'Ağ - gümüşü', value: 'Ağ - gümüşü' },
                  { title: 'Qara - gümüşü', value: 'Qara - gümüşü' },
                  { title: 'Sarı - yaşıl', value: 'Sarı - yaşıl' },
                  { title: 'Mavi - bütün rənglər var', value: 'Mavi - bütün rənglər var' },
                  { title: 'Göy milyoner', value: 'Göy milyoner' },
                  { title: 'Qara - qızılı', value: 'Qara - qızılı' },
                  { title: 'Ağ - qara', value: 'Ağ - qara' },
                  { title: 'Qızılı - qəhvəyi', value: 'Qızılı - qəhvəyi' },
                ],
              },
            },
            {
              name: 'images',
              title: '📸 Şəkillər (1-3 ədəd)',
              type: 'array',
              validation: Rule => Rule.min(1).max(3).required(),
              of: [{
                type: 'image',
                options: { hotspot: true },
                fields: [
                  {
                    name: 'alt',
                    title: 'Alt mətn (şəkil təsviri)',
                    type: 'string',
                    description: 'Google və səsli oxuyucular bunu istifadə edir. Boş saxlasan, məhsul adından avtomatik yaranır.',
                  },
                ],
              }],
            },
            {
              name: 'price',
              title: 'Əsas qiymət (AZN)',
              description: 'Yuxarıdakı kalkulyator alış qiymətindən avtomatik doldurur. İstəsən əllə də dəyişə bilərsən.',
              type: 'number',
              validation: Rule => Rule.required().min(0),
            },
            {
              name: 'discountPrice',
              title: 'Endirimli qiymət (AZN) - məcburi deyil',
              description: 'Saytda müştərinin gördüyü qiymət. Kalkulyator avtomatik doldurur, əllə də dəyişə bilərsən.',
              type: 'number',
              validation: Rule => Rule.custom((value, context) => {
                if (value === undefined || value === null) return true;
                const price = Number(context.parent?.price);
                const discount = Number(value);
                if (!Number.isFinite(discount) || discount <= 0) return 'Endirimli qiymət 0-dan böyük olmalıdır.';
                if (!Number.isFinite(price) || discount >= price) return 'Endirimli qiymət əsas qiymətdən aşağı olmalıdır.';
                return true;
              }).warning(),
            },
            {
              name: 'inStock',
              title: 'Stokda var?',
              type: 'boolean',
              description: 'Söndürsən — bu variant saytda "Bitib" kimi görünür və sifariş edilə bilməz.',
              initialValue: true,
            }
          ],
          preview: {
            select: {
              modelName: 'modelName',
              colorName: 'colorName',
              inStock: 'inStock',
              price: 'price',
              discountPrice: 'discountPrice',
              media: 'images.0'
            },
            prepare({ modelName, colorName, inStock, price, discountPrice, media }) {
              const model = modelName || '-';
              const color = colorName ? `● ${colorName}` : '-';
              const stockBadge = inStock === false ? '❌ Bitib' : '✅ Stokda';
              const validDiscount = Number.isFinite(Number(discountPrice)) && Number(discountPrice) > 0 && Number(discountPrice) < Number(price);
              const priceText = validDiscount ? `${discountPrice} AZN` : `${price} AZN`;
              return {
                title: `${model} | ${color}`,
                subtitle: `${priceText} | ${stockBadge}`,
                media
              }
            }
          }
        }
      ]
    },

    // 🎟 MƏHSULA ÖZƏL ENDİRİM KODU (istəyəndə aç, məcburi deyil)
    {
      name: 'hasCoupons',
      title: '🎟 Bu məhsulda endirim kodu olsun?',
      type: 'boolean',
      initialValue: false,
      description: 'Açsan aşağıda kod və məbləğ yaza bilərsən. Söndürsən — kupon sahəsi tamam gizlənir.',
    },
    {
      name: 'coupons',
      title: '🎟 Endirim kodları',
      type: 'array',
      hidden: ({ parent }) => !parent?.hasCoupons,
      of: [
        {
          type: 'object',
          name: 'coupon',
          title: 'Kupon',
          fields: [
            {
              name: 'code',
              title: '🔑 Kupon kodu',
              type: 'string',
              description: 'Məs: RAVIO10 — böyük hərflər tövsiyə edilir',
              validation: Rule => Rule.required(),
            },
            {
              name: 'discountValue',
              title: '💵 Endirim məbləği (₼)',
              type: 'number',
              description: 'Neçə manat endirim ediləcək.',
              validation: Rule => Rule.required().min(1),
            },
          ],
          preview: {
            select: { code: 'code', discountValue: 'discountValue' },
            prepare({ code, discountValue }) {
              return {
                title: code || 'Kod',
                subtitle: `${discountValue ?? 0}₼ endirim`,
              };
            },
          },
        },
      ],
    },

    // 📦 QUTU SEÇİMLƏRİ — hər məhsul üçün ayrıca (boyunbağı qutusu ≠ üzük qutusu)
    {
      name: 'allowBoxSelection',
      title: '📦 Fərqli qutu seçimi aktivdir?',
      type: 'boolean',
      initialValue: false,
      fieldset: 'boxOptions',
      description: 'Aşağıda bu məhsula ən azı 1 qutu əlavə etsən, saytda "Əlavə ödənişlə fərqli qutu istəyirsiz?" sualı avtomatik görünəcək. Qutu siyahısı boşdursa, bu aç/bağla nə olursa olsun sualı görünmür.',
    },
    {
      name: 'customBoxOptions',
      title: '📦 Qutu variantları',
      type: 'array',
      fieldset: 'boxOptions',
      of: [
        {
          type: 'object',
          name: 'boxOption',
          title: 'Qutu',
          fields: [
            {
              name: 'id',
              title: 'ID (məcburi deyil, boş saxlaya bilərsən)',
              type: 'string',
            },
            {
              name: 'name',
              title: 'Ad',
              type: 'string',
              validation: Rule => Rule.required(),
            },
            {
              name: 'desc',
              title: 'Qısa açıqlama (məcburi deyil)',
              type: 'string',
            },
            {
              name: 'price',
              title: 'Əlavə qiymət (₼) — 0 yazsan "Pulsuz" görünür',
              type: 'number',
              validation: Rule => Rule.required().min(0),
            },
            {
              name: 'image',
              title: 'Qutunun şəkli',
              type: 'image',
              options: { hotspot: true },
            },
            {
              name: 'isActive',
              title: 'Saytda göstər?',
              type: 'boolean',
              initialValue: true,
            },
          ],
          preview: {
            select: { title: 'name', price: 'price', media: 'image', isActive: 'isActive' },
            prepare({ title, price, media, isActive }) {
              return {
                title: title || 'Qutu',
                subtitle: `${price ?? 0} ₼${isActive === false ? ' · ❌ Deaktiv' : ''}`,
                media,
              };
            },
          },
        },
      ],
    },

    // 💬 MÜŞTƏRİ RƏYLƏRİ (məhsul səhifəsində göstərilir)
    {
      name: 'reviews',
      title: '💬 Rəylər',
      type: 'array',
      fieldset: 'reviewsField',
      of: [
        {
          type: 'object',
          name: 'review',
          title: 'Rəy',
          fields: [
            {
              name: 'name',
              title: 'Müştərinin adı',
              type: 'string',
              validation: Rule => Rule.required(),
            },
            {
              name: 'rating',
              title: 'Reytinq (1-5)',
              type: 'number',
              validation: Rule => Rule.min(1).max(5),
            },
            {
              name: 'text',
              title: 'Rəy mətni',
              type: 'text',
              validation: Rule => Rule.required(),
            },
            {
              name: 'date',
              title: 'Tarix (məcburi deyil, sərbəst mətn)',
              type: 'string',
            },
            {
              name: 'photo',
              title: 'Müştəri şəkli (məcburi deyil)',
              type: 'image',
            },
            {
              name: 'isActive',
              title: 'Saytda göstər?',
              type: 'boolean',
              initialValue: true,
            },
          ],
          preview: {
            select: { title: 'name', rating: 'rating', text: 'text', media: 'photo' },
            prepare({ title, rating, text, media }) {
              return {
                title: `${title || 'Müştəri'} ${rating ? `(${rating}★)` : ''}`,
                subtitle: text,
                media,
              };
            },
          },
        },
      ],
    },

    // 🔑 AVTOMATLAŞDIRMA ÜÇÜN DAXİLİ AÇAR (Google Drive qovluq adı)
    {
      name: 'sourceKey',
      title: 'Mənbə açarı (Drive qovluq adı)',
      type: 'string',
      description: 'Avtomatik doldurulur. Bu sahəni əl ilə dəyişməyin — Make.com bunu istifadə edərək eyni məhsulun rəng/model variantlarını tanıyır.',
      readOnly: true,
      fieldset: 'technical',
    },
  ],

  fieldsets: [
    {
      name: 'english',
      title: '🇬🇧 English (hazırda istifadə olunmur)',
      description: 'İngilis versiyası dayandırılıb — bu sahələri doldurmaq məcburi deyil.',
      options: { collapsible: true, collapsed: true },
    },
    {
      name: 'seo',
      title: '🔍 SEO (Google üçün)',
      description: 'Doldurmasan da sayt işləyir — avtomatik yaranır. Doldursan Google-da daha dəqiq görünür.',
      options: { collapsible: true, collapsed: true },
    },
    {
      name: 'boxOptions',
      title: '📦 Qutu Seçimləri',
      description: 'Yalnız bu məhsula uyğun qutuları əlavə et (boyunbağı qutusu üzük qutusu ilə eyni olmaya bilər). Boş saxlasan, saytda heç bir qutu sualı göstərilmir.',
      options: { collapsible: true, collapsed: false },
    },
    {
      name: 'reviewsField',
      title: '💬 Rəylər',
      options: { collapsible: true, collapsed: true },
    },
    {
      name: 'technical',
      title: '⚙️ Texniki (toxunma)',
      options: { collapsible: true, collapsed: true },
    },
  ],
  preview: {
    select: {
      title: 'name',
      variants: 'variants',
    },
    prepare(selection) {
      const { title, variants } = selection;
      const variantList = variants && Array.isArray(variants) ? variants : [];
      const inStockCount = variantList.filter(v => v?.inStock !== false).length;
      const subtitle = variantList.length
        ? (inStockCount === 0 ? '❌ Hamısı bitib' : `✅ ${inStockCount}/${variantList.length} variant stokda`)
        : 'Variant yoxdur';
      return {
        title: title || 'Məhsul',
        subtitle,
      }
    },
  },
}