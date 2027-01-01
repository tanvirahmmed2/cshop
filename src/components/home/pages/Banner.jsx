import Image from 'next/image';
import Link from 'next/link';

export default function Banner({ src = '/banner.png', alt = 'Promotional banner', href = '/products', priority = false }) {
  const image = (
    <Image
      src={src}
      alt={alt}
      width={1920}
      height={640}
      sizes="(max-width: 768px) 100vw, calc(100vw - 16rem)"
      priority={priority}
      className="w-full h-auto block object-cover"
    />
  );

  return (
    <section className="w-full bg-[var(--bg)]">
      {href ? (
        <Link href={href} className="block w-full overflow-hidden">
          {image}
        </Link>
      ) : (
        <div className="w-full overflow-hidden">{image}</div>
      )}
    </section>
  );
}
