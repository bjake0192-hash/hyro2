import { Building2, Target, Eye, Heart, ArrowRight, Zap, Shield, TrendingUp, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { usePageTitle } from '../hooks/usePageTitle';

export default function AboutPage() {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  
  usePageTitle('About Us');

  return (
    <div className="min-h-screen bg-white">
      <div className="relative h-[300px] sm:h-[400px] md:h-[500px] bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <img
            src="https://images.pexels.com/photos/1117452/pexels-photo-1117452.jpeg?auto=compress&cs=tinysrgb&w=1920"
            alt="Construction equipment"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 h-full flex flex-col justify-center items-center text-center py-8">
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-7xl font-bold text-white tracking-tight mb-4 sm:mb-6">
            About Hyro
          </h1>
          <p className="text-base sm:text-lg md:text-xl lg:text-2xl text-slate-200 max-w-3xl px-2">
            Redefining equipment access for builders, creators, and innovators worldwide
          </p>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-16 sm:h-20 md:h-24 bg-gradient-to-t from-white to-transparent"></div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 sm:-mt-12 relative z-10">
        <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 p-6 sm:p-8 md:p-12 mb-12 sm:mb-16">
          <div className="grid md:grid-cols-2 gap-8 sm:gap-12 items-center">
            <div className="order-2 md:order-1">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 mb-4 sm:mb-6">
                Equipment access, reimagined
              </h2>
              <p className="text-base sm:text-lg text-slate-700 leading-relaxed mb-3 sm:mb-4">
                At Hyro, we're redefining the way people access equipment. Whether you're building, creating, or tackling a one-off project, we believe you shouldn't have to own everything to get the job done.
              </p>
              <p className="text-base sm:text-lg text-slate-700 leading-relaxed mb-3 sm:mb-4">
                Hyro connects businesses and individuals to the tools, machines, and gear they need — when they need it. Through our smart digital platform, hiring equipment is faster, easier, and more transparent than ever before.
              </p>
              <p className="text-base sm:text-lg text-slate-700 leading-relaxed">
                We're combining technology with industry know-how to eliminate downtime, simplify logistics, and keep your projects moving forward. No hidden fees. No endless calls. Just reliable equipment, delivered where you need it, powered by a network you can trust.
              </p>
            </div>
            <div className="relative h-[250px] sm:h-[300px] md:h-[400px] rounded-xl sm:rounded-2xl overflow-hidden shadow-lg order-1 md:order-2">
              <img
                src="https://images.pexels.com/photos/585419/pexels-photo-585419.jpeg?auto=compress&cs=tinysrgb&w=800"
                alt="Digital platform"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6 sm:gap-8 mb-12 sm:mb-16">
          <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl shadow-xl">
            <img
              src="https://images.pexels.com/photos/3184292/pexels-photo-3184292.jpeg?auto=compress&cs=tinysrgb&w=800"
              alt="Mission"
              className="w-full h-64 sm:h-72 md:h-80 object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/70 to-transparent"></div>
            <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 text-white">
              <div className="flex items-center mb-3 sm:mb-4">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white rounded-lg sm:rounded-xl flex items-center justify-center mr-3 sm:mr-4 flex-shrink-0">
                  <Target className="w-5 h-5 sm:w-6 sm:h-6 text-slate-900" />
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold">Our Mission</h2>
              </div>
              <p className="text-base sm:text-lg text-slate-100 leading-relaxed">
                To make equipment access effortless — empowering people to build, create, and move forward without barriers.
              </p>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl shadow-xl">
            <img
              src="https://images.pexels.com/photos/3862130/pexels-photo-3862130.jpeg?auto=compress&cs=tinysrgb&w=800"
              alt="Vision"
              className="w-full h-64 sm:h-72 md:h-80 object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/70 to-transparent"></div>
            <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 text-white">
              <div className="flex items-center mb-3 sm:mb-4">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white rounded-lg sm:rounded-xl flex items-center justify-center mr-3 sm:mr-4 flex-shrink-0">
                  <Eye className="w-5 h-5 sm:w-6 sm:h-6 text-slate-900" />
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold">Our Vision</h2>
              </div>
              <p className="text-base sm:text-lg text-slate-100 leading-relaxed">
                A world where equipment is shared efficiently, sustainably, and intelligently — so everyone has the tools to get things done.
              </p>
            </div>
          </div>
        </div>

        <div className="mb-12 sm:mb-16">
          <div className="text-center mb-8 sm:mb-12">
            <div className="inline-flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 bg-slate-900 rounded-xl sm:rounded-2xl mb-3 sm:mb-4">
              <Heart className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-slate-900">Our Values</h2>
            <p className="text-lg sm:text-xl text-slate-600 mt-3 sm:mt-4 px-4">The principles that guide everything we do</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl sm:rounded-2xl p-6 sm:p-8 border border-blue-100 hover:shadow-lg transition-shadow">
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-blue-600 rounded-lg sm:rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                <Zap className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2 sm:mb-3">Simplicity</h3>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">We streamline every step of the hire process.</p>
            </div>

            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl sm:rounded-2xl p-6 sm:p-8 border border-green-100 hover:shadow-lg transition-shadow">
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-green-600 rounded-lg sm:rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                <Shield className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2 sm:mb-3">Reliability</h3>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">Every piece of gear on Hyro meets high quality and safety standards.</p>
            </div>

            <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl sm:rounded-2xl p-6 sm:p-8 border border-orange-100 hover:shadow-lg transition-shadow">
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-orange-600 rounded-lg sm:rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                <TrendingUp className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2 sm:mb-3">Innovation</h3>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">We're constantly improving with data, automation, and design.</p>
            </div>

            <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl sm:rounded-2xl p-6 sm:p-8 border border-slate-200 hover:shadow-lg transition-shadow">
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-slate-700 rounded-lg sm:rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                <Users className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2 sm:mb-3">Trust</h3>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">We build long-term relationships — with our partners, users, and communities.</p>
            </div>
          </div>
        </div>

        <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl mb-12 sm:mb-16">
          <img
            src="https://images.pexels.com/photos/3862379/pexels-photo-3862379.jpeg?auto=compress&cs=tinysrgb&w=1920"
            alt="Why Hyro"
            className="w-full h-[400px] sm:h-[450px] md:h-[500px] object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-slate-900/90 to-transparent"></div>
          <div className="absolute inset-0 flex items-center">
            <div className="max-w-2xl mx-4 sm:mx-8 md:mx-16 text-white">
              <div className="flex flex-col sm:flex-row items-start sm:items-center mb-4 sm:mb-6">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white rounded-xl sm:rounded-2xl flex items-center justify-center mb-3 sm:mb-0 sm:mr-6 flex-shrink-0">
                  <Building2 className="w-6 h-6 sm:w-8 sm:h-8 text-slate-900" />
                </div>
                <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold">Why Hyro</h2>
              </div>
              <p className="text-lg sm:text-xl md:text-2xl text-slate-100 leading-relaxed mb-4 sm:mb-6">
                Because we're not just another rental company — we're a platform built for speed, transparency, and growth.
              </p>
              <p className="text-lg sm:text-xl md:text-2xl text-slate-100 leading-relaxed mb-6 sm:mb-8">
                From solo contractors to large-scale operations, Hyro gives everyone the power to hire smarter.
              </p>
              <button
                onClick={() => navigate('/')}
                className="inline-flex items-center px-6 py-3 sm:px-8 sm:py-4 bg-white text-slate-900 rounded-lg sm:rounded-xl font-semibold hover:bg-slate-100 transition-colors shadow-lg hover:shadow-xl transform hover:scale-105 transition-transform text-sm sm:text-base"
              >
                Explore Equipment
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 ml-2" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
 