import banner0 from "../../assets/class-banners/mathematics.png";
import banner1 from "../../assets/class-banners/language-literature.png";
import banner2 from "../../assets/class-banners/foreign-languages.png";
import banner3 from "../../assets/class-banners/natural-sciences.png";
import banner4 from "../../assets/class-banners/history.png";
import banner5 from "../../assets/class-banners/geography.png";
import banner6 from "../../assets/class-banners/arts-music.png";
import banner7 from "../../assets/class-banners/physical-education.png";

export const CLASS_BANNERS = [
  { id: "mathematics", label: "Mathematics", src: banner0 },
  { id: "language-literature", label: "Language & Literature", src: banner1 },
  { id: "foreign-languages", label: "Foreign Languages", src: banner2 },
  { id: "natural-sciences", label: "Natural Sciences", src: banner3 },
  { id: "history", label: "History", src: banner4 },
  { id: "geography", label: "Geography", src: banner5 },
  { id: "arts-music", label: "Arts & Music", src: banner6 },
  { id: "physical-education", label: "Physical Education", src: banner7 },
] as const;

export function classBanner(classId: string, bannerId?: string | null) {
  return CLASS_BANNERS.find(banner => banner.id === bannerId)
    ?? CLASS_BANNERS[Array.from(classId).reduce((sum, char) => sum + char.charCodeAt(0), 0) % CLASS_BANNERS.length];
}
