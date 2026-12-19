import type { Metadata } from 'next';
import { ArrowUpRight, Camera, Clock3, CreditCard, Mail, MapPin, Phone, Truck } from 'lucide-react';

export const metadata: Metadata = { title: 'Доставка и контакты' };

const mapUrl = 'https://www.google.com/maps/search/?api=1&query=%D0%90%D1%83%D1%8D%D0%B7%D0%BE%D0%B2%D0%B0%2037%2C%20%D0%90%D0%BB%D0%BC%D0%B0%D1%82%D1%8B';
const mapEmbed = 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1453.1041694204027!2d76.90140085810515!3d43.24705524852309!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3883694767099875%3A0x50e3caa70518f6d8!2z0YPQu9C40YbQsCDQkNGD0Y3Qt9C-0LLQsCAzNywg0JDQu9C80LDRgtGLIDA1MDAwMA!5e0!3m2!1sru!2skz!4v1593433691563!5m2!1sru!2skz';
const contacts = [
  { icon: Phone, href: 'tel:+77085293662', label: '+7 708 529 36 62' },
  { icon: Phone, href: 'tel:+77272206315', label: '+7 727 220 63 15' },
  { icon: Mail, href: 'mailto:info@daeda.kz', label: 'info@daeda.kz' },
  { icon: Camera, href: 'https://www.instagram.com/daeda.kz/', label: 'Instagram · daeda.kz' },
];

export default function DeliveryPage() {
  return (
    <main className="page-width space-y-6 py-6 sm:py-10">
      <div className="rounded-3xl border bg-secondary px-5 py-7 sm:px-8 sm:py-8">
        <p className="mb-2 text-sm font-medium text-muted-foreground">Алматы</p>
        <h1 className="text-4xl font-bold tracking-tight text-primary sm:text-5xl">Доставка и контакты</h1>
        <a href="#contacts" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline">
          Связаться с нами <ArrowUpRight size={16} aria-hidden />
        </a>
      </div>
      <section aria-label="Условия доставки" className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 rounded-2xl border bg-card p-5 sm:p-6">
          <Clock3 className="text-primary" aria-hidden />
          <h2 className="text-xl font-bold text-primary">График приёма заявок</h2>
          <p className="text-muted-foreground">Ежедневно</p>
          <dl className="space-y-2 text-sm">
            <div className="flex flex-wrap justify-between gap-x-3"><dt>На текущий день</dt><dd className="font-semibold">09:00–12:00</dd></div>
            <div className="flex flex-wrap justify-between gap-x-3"><dt>На следующий день</dt><dd className="font-semibold">12:00–17:00</dd></div>
          </dl>
        </div>
        <div className="space-y-3 rounded-2xl border bg-card p-5 sm:p-6">
          <Truck className="text-primary" aria-hidden />
          <h2 className="text-xl font-bold text-primary">Стоимость доставки</h2>
          <p className="text-muted-foreground">Стоимость зависит от расстояния. Точную сумму уточним после оформления заказа. Подробности можно узнать по телефону.</p>
        </div>
        <div className="space-y-3 rounded-2xl border bg-card p-5 sm:p-6">
          <CreditCard className="text-primary" aria-hidden />
          <h2 className="text-xl font-bold text-primary">Оплата</h2>
          <p className="text-muted-foreground">Для юридических лиц доступен наличный и безналичный расчёт. Физические лица оплачивают заказ наличными при доставке курьером.</p>
        </div>
      </section>
      <section id="contacts" className="grid scroll-mt-4 gap-6 overflow-hidden rounded-2xl border bg-card p-5 sm:p-6 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="mb-3 text-2xl font-bold text-primary">Контакты</h2>
          <address className="not-italic">
            <ul>
              {contacts.map(({ icon: Icon, href, label }) => (
                <li key={href}>
                  <a href={href} className="flex min-h-11 w-fit items-center gap-3 text-primary hover:underline">
                    <Icon size={18} aria-hidden /> {label}
                  </a>
                </li>
              ))}
              <li>
                <a href={mapUrl} className="flex min-h-11 w-fit items-center gap-3 text-primary hover:underline">
                  <MapPin size={18} aria-hidden /> Алматы, ул. Ауэзова, 37
                </a>
              </li>
            </ul>
          </address>
        </div>
        <iframe src={mapEmbed} title="Да! Еда на карте Алматы, ул. Ауэзова, 37" className="min-h-64 w-full rounded-xl border bg-muted" loading="lazy" allowFullScreen />
      </section>
    </main>
  );
}
