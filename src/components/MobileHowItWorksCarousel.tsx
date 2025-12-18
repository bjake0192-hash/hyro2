function MobileHowItWorksCarousel() {
  const steps = [
    { Icon: Search, title: "Search", text: "Find equipment fast based on your needs." },
    { Icon: CheckCircle, title: "Choose", text: "Compare pricing, reviews and availability." },
    { Icon: Truck, title: "Receive", text: "Pickup or get quick delivery to your site." },
  ];

  const [index, setIndex] = useState(0);

  const prev = () => setIndex((i) => (i - 1 + steps.length) % steps.length);
  const next = () => setIndex((i) => (i + 1) % steps.length);

  const step = steps[index];

  return (
    <div className="relative text-center">

      <motion.div
        key={index}
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -40 }}
        transition={{ duration: 0.4 }}
        className="bg-white rounded-3xl shadow-xl p-10"
      >
        <div className="w-16 h-16 mx-auto mb-6 relative">
          <div className="absolute inset-0 bg-gradient-to-br from-sky-300 to-blue-600 rounded-2xl blur-md opacity-50"></div>
          <div className="relative bg-white rounded-2xl shadow flex items-center justify-center h-full">
            <step.Icon size={30} className="text-sky-600" />
          </div>
        </div>

        <div className="text-2xl font-semibold">{step.title}</div>
        <div className="text-slate-600 text-sm mt-2">{step.text}</div>
      </motion.div>

      {/* Controls */}
      <div className="flex justify-between mt-6 px-4">
        <button
          onClick={prev}
          className="px-4 py-2 bg-white rounded-full shadow text-sky-600"
        >
          ‹
        </button>
        <button
          onClick={next}
          className="px-4 py-2 bg-white rounded-full shadow text-sky-600"
        >
          ›
        </button>
      </div>

    </div>
  );
}