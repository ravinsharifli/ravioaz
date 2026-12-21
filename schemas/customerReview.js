export default {
  name: 'customerReview',
  title: 'Müştəri rəyləri',
  type: 'document',
  fields: [
    { name: 'name', title: 'Müştərinin adı', type: 'string', validation: Rule => Rule.required() },
    { name: 'product', title: 'Məhsul haqqında qeyd', type: 'string' },
    { name: 'text', title: 'Rəy', type: 'text', validation: Rule => Rule.required() },
    { name: 'rating', title: 'Qiymətləndirmə', type: 'number', validation: Rule => Rule.min(1).max(5) },
    { name: 'date', title: 'Tarix', type: 'string' },
    { name: 'order', title: 'Sıra', type: 'number' },
    { name: 'isActive', title: 'Aktiv', type: 'boolean', initialValue: true },
  ],
  preview: { select: { title: 'name', subtitle: 'product' } },
}
