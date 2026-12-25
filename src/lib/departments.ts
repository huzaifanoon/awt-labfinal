export interface Department {
  name: string;
  room: string;
  helps: string;
  color: string;
}

/** Each department has its own floor line colour, used everywhere in the app. */
export const departments: Department[] = [
  { name: "General", room: "G-04", helps: "Fever, flu, certificates", color: "#2f6db5" },
  { name: "Dental", room: "G-11", helps: "Tooth pain, cleaning", color: "#c8452f" },
  { name: "Eye", room: "F-02", helps: "Eyesight, screen strain", color: "#7a8b1e" },
  { name: "Physiotherapy", room: "F-07", helps: "Sports injuries, back pain", color: "#d98a00" },
  { name: "Counselling", room: "S-03", helps: "Stress, exams, sleep", color: "#23857b" },
  { name: "Skin", room: "S-09", helps: "Acne, allergies, rashes", color: "#a4487f" },
];

export const departmentColor = (name: string) =>
  departments.find((d) => d.name === name)?.color ?? "#5b6b78";
