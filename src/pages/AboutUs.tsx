import { FaGithub, FaLinkedin, FaEnvelope, FaCode } from "react-icons/fa6";
import { HiOutlineSparkles, HiOutlineAcademicCap, HiOutlineLightBulb } from "react-icons/hi2";
import { BsRocket, BsHeart, BsPeople } from "react-icons/bs";

const teamMembers = [
  {
    name: "Minh",
    avatar: "",
    color: "bg-primary-500",
    github: "#",
    linkedin: "#",
    email: "minh@example.com",
  },
  
];

const values = [
  {
    icon: <HiOutlineLightBulb className="w-6 h-6" />,
    title: "Innovation",
    description: "We constantly explore new technologies to deliver the best learning experience.",
    color: "bg-yellow-100 text-yellow-600",
  },
  {
    icon: <BsHeart className="w-6 h-6" />,
    title: "Passion",
    description: "We're passionate about education and helping learners achieve their goals.",
    color: "bg-red-100 text-red-600",
  },
  {
    icon: <BsPeople className="w-6 h-6" />,
    title: "Collaboration",
    description: "We believe in the power of teamwork and community-driven learning.",
    color: "bg-primary-100 text-primary-600",
  },
  {
    icon: <FaCode className="w-6 h-6" />,
    title: "Quality",
    description: "We're committed to delivering high-quality, well-crafted solutions.",
    color: "bg-green-100 text-green-600",
  },
];

function AboutUs() {
  return (
    <div className="min-h-screen bg-ink-50 text-ink-900">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        {/* Background blur */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-primary-100 blur-3xl rounded-full opacity-40" />
        
        <div className="relative max-w-6xl mx-auto px-6 pt-20 pb-16 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-50 border border-primary-200 mb-6 animate-fade-in-down">
            <HiOutlineSparkles className="w-4 h-4 text-primary-600" />
            <span className="text-sm font-medium text-primary-700">Meet Our Team</span>
          </div>
          
          <h1 className="text-5xl md:text-6xl font-bold mb-6 animate-fade-in-up">
            About <span className="text-primary-600">Us</span>
          </h1>
          
          <p className="text-xl text-ink-500 max-w-2xl mx-auto animate-fade-in-up animate-delay-100">
            We're a team of passionate developers dedicated to making learning more accessible and engaging through innovative roadmap tools.
          </p>
        </div>
      </div>

      {/* Mission Section */}
      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div className="animate-fade-in-up">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-100 text-purple-600 text-sm mb-4">
              <BsRocket className="w-4 h-4" />
              Our Mission
            </span>
            <h2 className="text-3xl md:text-4xl font-bold mb-6">
              Empowering Learners to Achieve Their Goals
            </h2>
            <p className="text-ink-500 mb-6 leading-relaxed">
              We believe that everyone deserves access to structured, high-quality learning paths. 
              Our platform helps learners visualize their journey, track progress, and stay motivated 
              throughout their educational endeavors.
            </p>
            <p className="text-ink-500 leading-relaxed">
              Whether you're learning to code, picking up a new skill, or advancing your career, 
              our roadmap tools provide the guidance and structure you need to succeed.
            </p>
          </div>
          
          <div className="relative animate-fade-in-up animate-delay-200">
            <div className="absolute inset-0 bg-primary-100 rounded-3xl blur-2xl opacity-40" />
            <div className="relative bg-white rounded-3xl p-8 border border-ink-200 shadow-sm">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-14 h-14 rounded-2xl bg-primary-600 flex items-center justify-center">
                  <HiOutlineAcademicCap className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold">500+</h3>
                  <p className="text-ink-500 text-sm">Roadmaps Created</p>
                </div>
              </div>
              <div className="flex items-center gap-4 mb-6">
                <div className="w-14 h-14 rounded-2xl bg-purple-500 flex items-center justify-center">
                  <BsPeople className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold">1,000+</h3>
                  <p className="text-ink-500 text-sm">Active Learners</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-orange-500 flex items-center justify-center">
                  <BsHeart className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold">95%</h3>
                  <p className="text-ink-500 text-sm">Satisfaction Rate</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Team Section */}
      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="text-center mb-12">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-100 text-primary-600 text-sm mb-4">
            <BsPeople className="w-4 h-4" />
            Our Team
          </span>
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Meet the People Behind the Project
          </h2>
          <p className="text-ink-500 max-w-2xl mx-auto">
            A dedicated team of developers working together to create the best learning roadmap platform.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-8">
          {teamMembers.map((member, index) => (
            <div
              key={member.name}
              className={`group relative w-full md:w-80 animate-fade-in-up animate-delay-${(index + 1) * 100}`}
            >
              {/* Card glow effect */}
              <div className={`absolute -inset-0.5 ${member.color} rounded-3xl opacity-0 group-hover:opacity-20 blur-xl transition-all duration-500`} />
              
              <div className="relative bg-white rounded-3xl p-6 border border-ink-200 hover:border-ink-300 transition-all duration-300 h-full shadow-sm hover:shadow-md">
                {/* Avatar */}
                <div className="relative w-24 h-24 mx-auto mb-4">
                  <div className={`absolute inset-0 ${member.color} rounded-2xl blur-lg opacity-30`} />
                  <div className="relative w-full h-full rounded-2xl overflow-hidden ring-4 ring-ink-100">
                    <img
                      src={member.avatar}
                      alt={member.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(member.name)}&background=random&size=200`;
                      }}
                    />
                  </div>
                </div>

                {/* Info */}
                <div className="text-center mb-6">
                  <h3 className="text-xl font-bold">{member.name}</h3>
                </div>

                {/* Social Links */}
                <div className="flex justify-center gap-3">
                  <a
                    href={member.github}
                    className="w-10 h-10 rounded-xl bg-ink-100 border border-ink-200 flex items-center justify-center text-ink-500 hover:text-ink-900 hover:bg-ink-200 transition-all"
                  >
                    <FaGithub className="w-5 h-5" />
                  </a>
                  <a
                    href={member.linkedin}
                    className="w-10 h-10 rounded-xl bg-ink-100 border border-ink-200 flex items-center justify-center text-ink-500 hover:text-primary-600 hover:bg-primary-50 transition-all"
                  >
                    <FaLinkedin className="w-5 h-5" />
                  </a>
                  <a
                    href={`mailto:${member.email}`}
                    className="w-10 h-10 rounded-xl bg-ink-100 border border-ink-200 flex items-center justify-center text-ink-500 hover:text-primary-600 hover:bg-primary-50 transition-all"
                  >
                    <FaEnvelope className="w-5 h-5" />
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Values Section */}
      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="text-center mb-12">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-green-100 text-green-600 text-sm mb-4">
            <HiOutlineLightBulb className="w-4 h-4" />
            Our Values
          </span>
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            What Drives Us Forward
          </h2>
        </div>

        <div className="grid md:grid-cols-4 gap-6">
          {values.map((value, index) => (
            <div
              key={value.title}
              className={`bg-white rounded-2xl p-6 border border-ink-200 hover:border-ink-300 transition-all hover-lift shadow-sm animate-fade-in-up animate-delay-${(index + 1) * 100}`}
            >
              <div className={`w-12 h-12 rounded-xl ${value.color} flex items-center justify-center mb-4`}>
                {value.icon}
              </div>
              <h3 className="text-lg font-semibold mb-2">{value.title}</h3>
              <p className="text-ink-500 text-sm leading-relaxed">{value.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CTA Section */}
      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="relative">
          <div className="absolute inset-0 bg-primary-100 rounded-3xl blur-2xl opacity-30" />
          <div className="relative bg-white rounded-3xl p-12 border border-ink-200 shadow-sm text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Ready to Start Your Learning Journey?
            </h2>
            <p className="text-ink-500 max-w-xl mx-auto mb-8">
              Join thousands of learners who are already using our platform to achieve their goals.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a
                href="/auth/?section=sign-up"
                className="inline-flex items-center justify-center gap-2 px-8 py-3 bg-ink-900 text-white font-semibold rounded-xl hover:bg-ink-800 transition-all"
              >
                <BsRocket className="w-5 h-5" />
                Get Started Free
              </a>
              <a
                href="/dashboard"
                className="inline-flex items-center justify-center gap-2 px-8 py-3 bg-ink-100 border border-ink-200 text-ink-700 font-semibold rounded-xl hover:bg-ink-200 transition-all"
              >
                Explore Roadmaps
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Footer spacing */}
      <div className="h-16" />
    </div>
  );
}

export default AboutUs;
