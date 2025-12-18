import { motion } from "framer-motion";

export default function HowItWorksStep({ number, Icon, title, text, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay }}
      whileHover={{ scale: 1.06 }}
      className="relative rounded-3xl backdrop-blur-xl bg-white/40 border border-white/20 shadow-xl p-8 flex flex-col items-center text-center"
    >

      {/* Glowing step badge */}
      <div className="relative mb-6">
        <div className="absolute -inset-3 rounded-full bg-gradient-to-br from-sky-300 to-blue-600 opacity-40 blur-2xl"></div>

        <div className="relative w-16 h-16 rounded-full bg-white/70 shadow-lg border border-white/40 flex flex-col items-center justify-center">
          <span className="text-[10px] text-slate-500 -mb-0.5">STEP</span>
          <span className="text-lg font-bold text-sky-700">{number}</span>
        </div>
      </div>

      {/* Icon with glow */}
      <div className="relative mb-4">
        <div className="absolute -inset-2 bg-gradient-to-br from-blue-400 to-sky-500 opacity-30 blur-xl rounded-2xl"></div>
        <div className="relative w-16 h-16 bg-white rounded-2xl shadow-md flex items-center justify-center">
          <Icon size={32} className="text-sky-600" />
        </div>
      </div>

      <h3 className="text-xl font-semibold text-slate-800">{title}</h3>
      <p className="mt-2 text-slate-600 text-sm">{text}</p>
    </motion.div>
  );
}