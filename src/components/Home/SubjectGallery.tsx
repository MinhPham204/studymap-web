import artsMusic from "../../assets/home/arts-music.jpg";
import foreignLanguages from "../../assets/home/foreign-languages.jpg";
import geography from "../../assets/home/geography.jpg";
import history from "../../assets/home/history.jpg";
import languageLiterature from "../../assets/home/language-literature.jpg";
import mathematics from "../../assets/home/mathematics.jpg";
import naturalSciences from "../../assets/home/natural-sciences.jpg";
import physicalEducation from "../../assets/home/physical-education.jpg";

const subjects = [
  { label: "Mathematics", src: mathematics },
  { label: "Natural Sciences", src: naturalSciences },
  { label: "Language & Literature", src: languageLiterature },
  { label: "Foreign Languages", src: foreignLanguages },
  { label: "History", src: history },
  { label: "Geography", src: geography },
  { label: "Arts & Music", src: artsMusic },
  { label: "Physical Education", src: physicalEducation },
];

function SubjectGallery() {
  return (
    <ul className="mt-12 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
      {subjects.map((subject) => (
        <li
          key={subject.label}
          className="group overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm transition-shadow duration-200 hover:shadow-lg"
        >
          <div className="overflow-hidden">
            <img
              src={subject.src}
              alt=""
              width={720}
              height={480}
              loading="lazy"
              className="aspect-[3/2] w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
            />
          </div>
          <p className="px-3 py-3 text-sm font-semibold text-[var(--foreground)] sm:px-4">{subject.label}</p>
        </li>
      ))}
    </ul>
  );
}

export default SubjectGallery;
