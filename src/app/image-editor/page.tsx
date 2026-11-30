import type { Metadata } from "next";
import Link from "next/link";
import {
  BadgeCheck,
  ChevronDown,
  ChevronRight,
  Lock,
  Smartphone,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { getRelatedTools, getToolBySlug } from "@/config/tools";
import { ImageEditorClient } from "@/components/calculators/ImageEditorClient";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { ToolCard } from "@/components/tools/ToolCard";
import { JsonLd } from "@/components/seo/JsonLd";
import { AdSlot } from "@/components/monetization/AdSlot";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildWebApplicationSchema,
  type FaqItem,
} from "@/lib/schema";

const SLUG = "image-editor";
const tool = getToolBySlug(SLUG)!;

export const metadata: Metadata = {
  title:
    "Image Crop, Resize & Format Converter — Save as WebP, JPG & PNG Locally",
  description:
    "Crop the exact area you want to keep, resize image resolution, control quality or target KB, and convert between WebP, JPG, and PNG locally on mobile or desktop.",
  alternates: { canonical: `/${SLUG}` },
  openGraph: {
    title: "Image Crop, Resize & Format Converter — Tools BD",
    description:
      "All-in-one browser-only image tool: interactive visual crop, resolution resize, quality slider, target KB cap, and instant conversion between WebP, JPG, and PNG.",
    url: `${siteConfig.url}/${SLUG}`,
    type: "website",
  },
  twitter: {
    title: "Image Crop, Resize & Format Converter (WebP · JPG · PNG)",
    description:
      "Select the exact crop area, resize pixels or percentage, adjust image quality, and export as WebP, JPG, or PNG with zero uploads.",
  },
};

const FORMAT_GUIDE = [
  {
    format: "WebP (.webp)",
    compression: "Lossy (Q10–100)",
    transparency: "Yes (Full Alpha)",
    bestForEn:
      "Websites, blogs, e-commerce product photos & fast mobile loading (25%–35% smaller than JPG).",
    bestForBn:
      "ওয়েবসাইট, ব্লগ, ই-কমার্স পণ্যের ছবি ও দ্রুত লোডিংয়ের জন্য সেরা (JPG-এর চেয়ে ২৫–৩৫% ছোট)।",
  },
  {
    format: "JPG / JPEG (.jpg)",
    compression: "Lossy (Q10–100)",
    transparency: "No (Custom BG Fill)",
    bestForEn:
      "Bangladesh govt job portals (Teletalk/BCS), passport forms, photographs & universal sharing.",
    bestForBn:
      "সরকারি চাকরি/বিসিএস ফর্ম (টেলিটক), পাসপোর্ট ও সাধারণ ফটোগ্রাফির জন্য সর্বজনীন ফরম্যাট।",
  },
  {
    format: "PNG (.png)",
    compression: "Lossless",
    transparency: "Yes (Full Alpha)",
    bestForEn:
      "Logos, UI screenshots, crisp text graphics & transparent cutouts where zero compression artifacts matter.",
    bestForBn:
      "লোগো, স্ক্রিনশট, লেখাযুক্ত গ্রাফিক্স ও স্বচ্ছ ব্যাকগ্রাউন্ডের নিখুঁত মানের জন্য উপযোগী।",
  },
];

const PRESET_GUIDE = [
  {
    nameEn: "Teletalk / BCS Job Photo",
    nameBn: "টেলিটক / বিসিএস ছবি",
    size: "300 × 300 px",
    ratio: "1:1",
    formatTip: "JPG · ≤100 KB",
  },
  {
    nameEn: "Teletalk / BCS Signature",
    nameBn: "টেলিটক / বিসিএস স্বাক্ষর",
    size: "300 × 80 px",
    ratio: "15:4",
    formatTip: "JPG · ≤60 KB",
  },
  {
    nameEn: "Passport Square Photo",
    nameBn: "পাসপোর্ট স্কয়ার ছবি",
    size: "600 × 600 px",
    ratio: "1:1",
    formatTip: "JPG · Q90+",
  },
  {
    nameEn: "YouTube Thumbnail",
    nameBn: "ইউটিউব থাম্বনেইল",
    size: "1280 × 720 px",
    ratio: "16:9",
    formatTip: "JPG / WebP · ≤2 MB",
  },
  {
    nameEn: "Instagram Square Post",
    nameBn: "ইনস্টাগ্রাম পোস্ট",
    size: "1080 × 1080 px",
    ratio: "1:1",
    formatTip: "JPG / PNG",
  },
  {
    nameEn: "Story / Reels Cover",
    nameBn: "স্টোরি / রিলস কভার",
    size: "1080 × 1920 px",
    ratio: "9:16",
    formatTip: "JPG / WebP",
  },
];

const FAQS: FaqItem[] = [
  {
    questionEn: "Can I crop, resize, adjust quality, and change format all at once?",
    answerEn:
      "Yes. Drag the crop box handles to select the exact area you want to keep, pick your output format (WebP, JPG, or PNG), set a custom pixel width/height or percentage scale, and fine-tune quality or a target KB cap. Everything is rendered in a single pass right in your browser.",
    questionBn: "একসাথে কি ছবি ক্রপ, রিসাইজ, কোয়ালিটি কমানো ও ফরম্যাট বদলানো যাবে?",
    answerBn:
      "হ্যাঁ। ক্রপ বক্স টেনে পছন্দের অংশ বাছাই করুন, আউটপুট ফরম্যাট (WebP, JPG বা PNG) বেছে নিন, পিক্সেল বা শতাংশে রিসাইজ করুন এবং কোয়ালিটি বা KB সীমা ঠিক করে একবারেই ডাউনলোড করুন।",
  },
  {
    questionEn: "Does this image crop & converter tool work on mobile phones?",
    answerEn:
      "Yes. It is engineered specifically for Android Chrome, Samsung Internet, and iOS Safari—with touch-friendly 44px crop handles that prevent accidental page scrolling, safe in-memory file snapshotting for Android pickers, automatic canvas memory fallback for 48MP–64MP phone camera photos, and Bengali digit input support.",
    questionBn: "এই ইমেজ ক্রপ ও কনভার্টার টুলটি কি মোবাইল ব্রাউজারে কাজ করবে?",
    answerBn:
      "হ্যাঁ। এটি অ্যান্ড্রয়েড ক্রোম, স্যামসাং ইন্টারনেট ও আইফোন সাফারির জন্য বিশেষভাবে অপ্টিমাইজ করা—টাচ-ফ্রেন্ডলি ক্রপ হ্যান্ডেল, বড় ক্যামেরা ছবির মেমোরি সেফগার্ড এবং বাংলা সংখ্যা ইনপুট সাপোর্টসহ।",
  },
  {
    questionEn: "Are my photos uploaded to a server?",
    answerEn:
      "Never. All cropping, rotating, resizing, quality compression, and format conversion happen 100% locally inside your web browser using the HTML5 Canvas API. Personal photos, NID/passport pictures, and signatures never leave your device.",
    questionBn: "আমার ছবিগুলো কি কোনো সার্ভারে আপলোড হয়?",
    answerBn:
      "কখনই না। সমস্ত ক্রপ, রিসাইজ, কোয়ালিটি কম্প্রেশন ও ফরম্যাট রূপান্তর আপনার ব্রাউজারের ভেতরেই সম্পূর্ণ অফলাইনে সম্পন্ন হয়—কোনো ছবি সার্ভারে যায় না।",
  },
  {
    questionEn: "What happens to transparent backgrounds when converting PNG or WebP to JPG?",
    answerEn:
      "Because JPG does not support alpha transparency, transparent areas must be filled with a solid background color. Whenever you choose JPG output, a Background Fill Color picker appears (defaulting to crisp White #ffffff, with Black, Light Gray, or any custom color) so transparent logos never turn muddy black.",
    questionBn: "স্বচ্ছ PNG বা WebP ছবিকে JPG-তে রূপান্তর করলে ব্যাকগ্রাউন্ডের কী হয়?",
    answerBn:
      "JPG ফরম্যাট স্বচ্ছ ব্যাকগ্রাউন্ড সমর্থন করে না। তাই JPG বেছে নিলেই ব্যাকগ্রাউন্ড রঙ বাছাইয়ের অপশন দেখাবে (ডিফল্ট সাদা #ffffff, এছাড়া কালো বা যেকোনো পছন্দের রঙ)।",
  },
  {
    questionEn: "How do I prepare a Teletalk / BCS 300×300 photo under 100 KB?",
    answerEn:
      "Upload your portrait photo, click the 'Teletalk / BCS Photo 300×300' quick preset (which locks a 1:1 square crop box and sets 300×300 px output), drag the square over your face, choose JPG format, tap the '≤100KB' target chip, and click Download JPG.",
    questionBn: "টেলিটক বা বিসিএস-এর জন্য ১০০ KB-র নিচে ৩০০×৩০০ ছবি কীভাবে বানাবো?",
    answerBn:
      "ছবিটি আপলোড করে 'টেলিটক / বিসিএস ছবি 300×300' প্রিসেটে ক্লিক করুন, মুখমণ্ডলের ওপর বর্গাকার ক্রপ বক্সটি বসান, আউটপুট ফরম্যাট JPG ও টার্গেট '≤100KB' বেছে নিয়ে ডাউনলোড করুন।",
  },
  {
    questionEn: "Can I edit multiple images and download them together?",
    answerEn:
      "Yes. Drop or select multiple JPG, PNG, or WebP images at once. A compact filmstrip appears so you can click each image and adjust its individual crop and rotation, while sharing your format, quality, and resolution settings—then click 'Download all as ZIP'.",
    questionBn: "একসাথে একাধিক ছবি ক্রপ ও কনভার্ট করে কি ZIP ডাউনলোড করা যাবে?",
    answerBn:
      "হ্যাঁ। একসাথে একাধিক ছবি আপলোড করলে একটি ফিল্মস্ট্রিপ দেখাবে, যেখান থেকে প্রতিটি ছবি আলাদাভাবে ক্রপ করে এক ক্লিকেই সবগুলো ZIP হিসেবে ডাউনলোড করতে পারবেন।",
  },
];

export default function ImageEditorPage() {
  const related = getRelatedTools(SLUG);

  return (
    <>
      <JsonLd
        data={buildWebApplicationSchema({
          name: "Image Crop, Resize & Format Converter (WebP, JPG, PNG)",
          description:
            "All-in-one browser-only tool to crop any selected area, resize resolution, control quality or target KB, and convert between WebP, JPG, and PNG on mobile and desktop.",
          slug: SLUG,
          applicationCategory: "UtilitiesApplication",
        })}
      />
      <JsonLd data={buildFaqSchema(FAQS)} />
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Daily Utilities", path: "/#tools" },
          { name: tool.titleEn, path: `/${SLUG}` },
        ])}
      />

      {/* Page Header */}
      <section className="border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="print:hidden">
            <ol className="flex flex-wrap items-center gap-1 text-[13px] text-slate-500 dark:text-slate-400">
              <li>
                <Link
                  href="/"
                  className="hover:text-slate-900 dark:hover:text-white"
                >
                  Home
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-3.5 w-3.5" />
              </li>
              <li>
                <Link
                  href="/#tools"
                  className="hover:text-slate-900 dark:hover:text-white"
                >
                  Daily Utilities
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-3.5 w-3.5" />
              </li>
              <li
                aria-current="page"
                className="font-medium text-slate-900 dark:text-white"
              >
                {tool.titleEn}
              </li>
            </ol>
          </nav>

          <div className="mt-6 flex items-start gap-4">
            <ToolIcon icon={tool.icon} category={tool.category} size="lg" />
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl lg:text-4xl dark:text-white">
                Image Crop, Resize &amp; Format Converter
              </h1>
              <p className="mt-1 font-bangla text-[15px] text-slate-500 dark:text-slate-400">
                ছবির নির্দিষ্ট অংশ ক্রপ করুন, রেজোলিউশন ও কোয়ালিটি ঠিক করে WebP, JPG বা PNG-তে সেভ করুন
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-medium text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Crop · Resize · Quality · WebP / JPG / PNG
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              100% Browser-Side · Zero Uploads
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              Mobile Touch &amp; Android Ready
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Studio Workspace */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <ImageEditorClient />

        <AdSlot slotId="image-editor-mid" size="banner" />

        {/* Server-Rendered SEO Guide, Format Table, Presets, Worked Example & FAQs */}
        <article className="mx-auto max-w-5xl space-y-12">
          <section className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                How to crop, resize &amp; convert an image in one workflow
              </h2>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Upload or paste your image:
                  </strong>{" "}
                  Pick any <code className="text-xs">.jpg</code>,{" "}
                  <code className="text-xs">.jpeg</code>,{" "}
                  <code className="text-xs">.png</code>, or{" "}
                  <code className="text-xs">.webp</code> file from your phone or
                  computer (or press <kbd className="rounded border border-slate-300 px-1 text-[11px] dark:border-slate-700">Ctrl+V</kbd>).
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Select the area to keep:
                  </strong>{" "}
                  Drag any of the 8 handles or move the frame freely—or lock a
                  ratio such as <em>1:1</em>, <em>16:9</em>, or{" "}
                  <em>15:4</em>, and rotate/flip if needed.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">
                    Set resolution, format &amp; quality:
                  </strong>{" "}
                  Choose <strong>WebP</strong>, <strong>JPG</strong>, or{" "}
                  <strong>PNG</strong>, adjust quality or a target KB cap, check
                  the live Before/After preview, and download immediately.
                </li>
              </ol>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Worked example: 12MP phone photo to portal-ready JPG or WebP
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Suppose you captured a <strong className="text-slate-900 dark:text-white">4000 × 3000 px (3.8 MB)</strong>{" "}
                photo on your phone and need a{" "}
                <strong className="text-slate-900 dark:text-white">300 × 300 px JPG under 100 KB</strong>{" "}
                for a Bangladesh Teletalk/BCS form—or a{" "}
                <strong className="text-slate-900 dark:text-white">1280 × 720 px WebP</strong>{" "}
                for your blog. Instead of juggling three separate apps, you tap
                the <em>Teletalk 300×300</em> preset, position the square crop
                over your portrait, choose <em>JPG</em> + <em>≤100KB</em>, and
                export a crisp ~38 KB file in seconds—without your photo ever
                leaving your device.
              </p>
            </div>
          </section>

          {/* Format Comparison Table */}
          <section>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              WebP vs JPG vs PNG — choosing the right output format
            </h2>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full min-w-[580px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <th className="px-4 py-3">Format</th>
                    <th className="px-4 py-3">Compression</th>
                    <th className="px-4 py-3">Transparency</th>
                    <th className="px-4 py-3">Best Use (EN &amp; BN)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {FORMAT_GUIDE.map((row) => (
                    <tr key={row.format}>
                      <td className="whitespace-nowrap px-4 py-3 font-bold text-emerald-700 dark:text-emerald-400">
                        {row.format}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium tabular-nums text-slate-900 dark:text-white">
                        {row.compression}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
                        {row.transparency}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          {row.bestForEn}
                        </div>
                        <div className="mt-0.5 font-bangla text-xs text-slate-500 dark:text-slate-400">
                          {row.bestForBn}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Popular Crop & Resize Presets Table */}
          <section>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Popular crop ratios &amp; resolution presets
            </h2>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <th className="px-4 py-3">Use Case</th>
                    <th className="px-4 py-3">Resolution</th>
                    <th className="px-4 py-3">Aspect Ratio</th>
                    <th className="px-4 py-3">Recommended Export</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {PRESET_GUIDE.map((row) => (
                    <tr key={row.nameEn}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {row.nameEn}
                        </div>
                        <div className="font-bangla text-xs text-slate-500 dark:text-slate-400">
                          {row.nameBn}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {row.size}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-600 dark:text-slate-300">
                        {row.ratio}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                        {row.formatTip}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Bilingual FAQs */}
          <section>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Frequently asked questions
            </h2>
            <div className="mt-5 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {FAQS.map((faq) => (
                <details key={faq.questionEn} className="group">
                  <summary className="flex cursor-pointer items-start justify-between gap-4 px-5 py-4 select-none hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <span>
                      <span className="block text-[15px] font-semibold text-slate-900 dark:text-white">
                        {faq.questionEn}
                      </span>
                      <span className="mt-0.5 block font-bangla text-[13px] text-slate-500">
                        {faq.questionBn}
                      </span>
                    </span>
                    <ChevronDown
                      className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="space-y-2 px-5 pb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    <p>{faq.answerEn}</p>
                    <p className="font-bangla text-slate-500">{faq.answerBn}</p>
                  </div>
                </details>
              ))}
            </div>
          </section>

          {/* Related Tools */}
          {related.length > 0 && (
            <section>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Related tools
              </h2>
              <ul className="mt-5 grid gap-4 sm:grid-cols-3">
                {related.map((r) => (
                  <li key={r.slug}>
                    <ToolCard tool={r} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>
      </div>
    </>
  );
}
