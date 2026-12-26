import type { CaptainBirthDecade, CaptainLanguage, CaptainQuestion } from "@ahoy/shared";
import type { IconName } from "../ds";

export interface QuestionText {
  icon: IconName;
  /** Listedeki satır. */
  label: string;
  /** Pencerenin başlığı ve altındaki açıklama. */
  question: string;
  hint: string;
  placeholder?: string;
}

/** Kaptana sorulanlar. Sınırlar ve denetim: @ahoy/shared captain-story. */
export const QUESTIONS: Record<CaptainQuestion, QuestionText> = {
  seaSince: {
    icon: "ship-wheel",
    label: "Denizdeki yıllarım",
    question: "Hangi yıldan beri denizdesin?",
    hint: "Denizde çalışmaya başladığın yılı yaz; misafirler kaç yıldır denizde olduğunu görür.",
    placeholder: "Örn. 2009",
  },
  languages: {
    icon: "languages",
    label: "Konuştuğum diller",
    question: "Hangi dilleri konuşuyorsun?",
    hint: "Misafirinle rahatça anlaşabildiğin dilleri seç.",
  },
  home: {
    icon: "home",
    label: "Yaşadığım yer",
    question: "Nerede yaşıyorsun?",
    hint: "Şehir ya da semt yeter, açık adresini yazma.",
    placeholder: "Örn. Bozburun, Marmaris",
  },
  favoriteBay: {
    icon: "umbrella",
    label: "En sevdiğim koy",
    question: "En sevdiğin koy hangisi?",
    hint: "Demir atınca içinin rahatladığı yer. İstersen nedenini de ekle.",
    placeholder: "Örn. Selimiye, sabah suyu çarşaf gibi",
  },
  guestsAlways: {
    icon: "hand-heart",
    label: "Misafirlerim için hep yaptığım şey",
    question: "Misafirlerin için her zaman ne yaparsın?",
    hint: "Seninle denize çıkanların hatırladığı küçük bir alışkanlık.",
    placeholder: "Örn. Gün batımında çay demlerim",
  },
  boatLove: {
    icon: "sailboat",
    label: "Teknemin en sevdiğim yanı",
    question: "Teknenin en sevdiğin yanı ne?",
    hint: "Bir köşesi, bir huyu ya da hikâyesi olabilir.",
    placeholder: "Örn. Baş üstündeki gölgelik",
  },
  galley: {
    icon: "chef-hat",
    label: "Teknede en iyi yaptığım şey",
    question: "Teknenin mutfağında elinden en iyi ne gelir?",
    hint: "Kahvaltı, balık, kahve. Mutfağa girmiyorsan onu da yazabilirsin.",
    placeholder: "Örn. Izgara çipura",
  },
  work: {
    icon: "briefcase",
    label: "Mesleğim",
    question: "Kaptanlık dışında ne iş yaptın?",
    hint: "Bugünkü işin ya da denizden önceki mesleğin.",
    placeholder: "Örn. Emekli öğretmen",
  },
  bornDecade: {
    icon: "cake",
    label: "Doğduğum yıllar",
    question: "Hangi yıllarda doğdun?",
    hint: "Misafirler yalnızca dönemi görür, doğum tarihini değil.",
  },
  dreamRoute: {
    icon: "compass",
    label: "Hep gitmek istediğim yer",
    question: "Hep yelken açmak istediğin yer neresi?",
    hint: "Henüz gitmediğin bir liman, ada ya da rota.",
    placeholder: "Örn. Korsika",
  },
  song: {
    icon: "music",
    label: "Denizdeki şarkım",
    question: "Denizde en çok hangi şarkıyı açarsın?",
    hint: "Dümen başındayken çalan ilk şarkı.",
    placeholder: "Örn. Sezen Aksu, Gidiyorum",
  },
  pet: {
    icon: "paw-print",
    label: "Evcil hayvanım",
    question: "Evcil hayvanın var mı?",
    hint: "Adını ve türünü yaz. Seninle denize çıkıyorsa mutlaka belirt.",
    placeholder: "Örn. Köpeğim Pusula, teknede yaşar",
  },
  funFact: {
    icon: "sparkles",
    label: "Hakkımda az bilinen",
    question: "Hakkında çoğu kişinin bilmediği şey ne?",
    hint: "Beklenmedik ya da eğlenceli bir şey olabilir.",
    placeholder: "Örn. Ege'yi kürekle geçtim",
  },
  bookTitle: {
    icon: "book-open",
    label: "Hayatım kitap olsa adı",
    question: "Hayatın bir kitap olsaydı adı ne olurdu?",
    hint: "Ciddi de olabilir, komik de.",
    placeholder: "Örn. Rüzgâr Nereye, Ben Oraya",
  },
};

export const LANGUAGE_NAMES: Record<CaptainLanguage, string> = {
  tr: "Türkçe",
  en: "İngilizce",
  de: "Almanca",
  ru: "Rusça",
  ar: "Arapça",
  fr: "Fransızca",
  es: "İspanyolca",
  it: "İtalyanca",
  el: "Yunanca",
  uk: "Ukraynaca",
  nl: "Felemenkçe",
  bg: "Bulgarca",
  ro: "Rumence",
  fa: "Farsça",
  az: "Azerbaycanca",
  ku: "Kürtçe",
};

export const DECADE_NAMES: Record<CaptainBirthDecade, string> = {
  1930: "30'lu yıllar",
  1940: "40'lı yıllar",
  1950: "50'li yıllar",
  1960: "60'lı yıllar",
  1970: "70'li yıllar",
  1980: "80'li yıllar",
  1990: "90'lı yıllar",
  2000: "2000'li yıllar",
};
