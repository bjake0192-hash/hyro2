import { Search, Calendar, Truck, CheckCircle, Upload, MessageSquare, DollarSign, Star, ArrowRight, User, Store } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { usePageTitle } from '../hooks/usePageTitle';

export default function HowItWorksPage() {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  
  usePageTitle('How It Works');

  return (
    <div className="min-h-screen bg-white">
      <div className="relative h-[300px] sm:h-[400px] md:h-[500px] bg-gradient-to-br from-blue-600 via-cyan-600 to-blue-700 overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <img
            src="https://images.pexels.com/photos/416405/pexels-photo-416405.jpeg?auto=compress&cs=tinysrgb&w=1920"
            alt="How it works"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 h-full flex flex-col justify-center items-center text-center py-8">
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-7xl font-bold text-white tracking-tight mb-4 sm:mb-6">
            How It Works
          </h1>
          <p className="text-base sm:text-lg md:text-xl lg:text-2xl text-blue-100 max-w-3xl px-2">
            Simple, transparent, and efficient equipment hire for everyone
          </p>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-16 sm:h-20 md:h-24 bg-gradient-to-t from-white to-transparent"></div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 -mt-8 sm:-mt-12 relative z-10 pb-12 sm:pb-16">
        <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 p-6 sm:p-8 md:p-12 mb-12 sm:mb-16">
          <div className="text-center mb-8 sm:mb-12">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-slate-900 mb-3 sm:mb-4">
              Two Simple Journeys
            </h2>
            <p className="text-lg sm:text-xl text-slate-600 max-w-3xl mx-auto px-4">
              Whether you're looking to hire equipment or list your gear, Hyro makes it effortless
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-6 sm:gap-8">
            <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl sm:rounded-2xl p-5 sm:p-6 border-2 border-blue-200">
              <div className="flex items-center mb-4 sm:mb-6">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-600 rounded-lg sm:rounded-xl flex items-center justify-center mr-3 sm:mr-4 flex-shrink-0">
                  <User className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900">For Clients</h3>
              </div>
              <p className="text-base sm:text-lg text-slate-700 mb-3 sm:mb-4">Find and hire the equipment you need in minutes</p>
            </div>

            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl sm:rounded-2xl p-5 sm:p-6 border-2 border-green-200">
              <div className="flex items-center mb-4 sm:mb-6">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-600 rounded-lg sm:rounded-xl flex items-center justify-center mr-3 sm:mr-4 flex-shrink-0">
                  <Store className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900">For Vendors</h3>
              </div>
              <p className="text-base sm:text-lg text-slate-700 mb-3 sm:mb-4">List your equipment and start earning today</p>
            </div>
          </div>
        </div>

        <div className="mb-12 sm:mb-20">
          <div className="text-center mb-8 sm:mb-12">
            <div className="inline-flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 bg-blue-600 rounded-xl sm:rounded-2xl mb-3 sm:mb-4">
              <User className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-slate-900 mb-3 sm:mb-4">Client Journey</h2>
            <p className="text-lg sm:text-xl text-slate-600 px-4">Hire equipment in four simple steps</p>
          </div>

          <div className="relative">
            <div className="hidden lg:block absolute top-32 left-0 right-0 h-1 bg-gradient-to-r from-blue-200 via-blue-400 to-blue-600" style={{ width: '85%', margin: '0 auto' }}></div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 relative">
              <div className="text-center">
                <div className="relative mb-4 sm:mb-6 inline-block">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <Search className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-8 h-8 sm:w-10 sm:h-10 bg-white rounded-full flex items-center justify-center text-blue-600 font-bold text-lg sm:text-xl shadow-md border-2 border-blue-600">
                    1
                  </div>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2 sm:mb-3">Search & Browse</h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed px-2">
                  Find the perfect equipment by searching categories, locations, or specific needs. Filter by price, availability, and ratings.
                </p>
              </div>

              <div className="text-center">
                <div className="relative mb-4 sm:mb-6 inline-block">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <Calendar className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-8 h-8 sm:w-10 sm:h-10 bg-white rounded-full flex items-center justify-center text-cyan-600 font-bold text-lg sm:text-xl shadow-md border-2 border-cyan-600">
                    2
                  </div>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2 sm:mb-3">Select Dates</h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed px-2">
                  Choose your rental period with our intuitive calendar. See real-time availability and instant pricing for your selected dates.
                </p>
              </div>

              <div className="text-center">
                <div className="relative mb-4 sm:mb-6 inline-block">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <CheckCircle className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-8 h-8 sm:w-10 sm:h-10 bg-white rounded-full flex items-center justify-center text-blue-700 font-bold text-lg sm:text-xl shadow-md border-2 border-blue-700">
                    3
                  </div>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2 sm:mb-3">Book & Pay</h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed px-2">
                  Secure checkout with multiple payment options. Get instant confirmation and connect with your vendor through our messaging system.
                </p>
              </div>

              <div className="text-center">
                <div className="relative mb-4 sm:mb-6 inline-block">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 bg-gradient-to-br from-cyan-600 to-cyan-700 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <Truck className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-8 h-8 sm:w-10 sm:h-10 bg-white rounded-full flex items-center justify-center text-cyan-700 font-bold text-lg sm:text-xl shadow-md border-2 border-cyan-700">
                    4
                  </div>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2 sm:mb-3">Receive & Use</h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed px-2">
                  Get your equipment delivered or arrange pickup. Use it for your project, then return it. Leave a review to help others.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 sm:mt-12 relative overflow-hidden rounded-2xl sm:rounded-3xl shadow-xl">
            <img
              src="https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=1920"
              alt="Client using equipment"
              className="w-full h-56 sm:h-64 object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-blue-900/80 to-transparent flex items-center">
              <div className="max-w-xl mx-4 sm:mx-8 text-white">
                <h3 className="text-2xl sm:text-3xl font-bold mb-3 sm:mb-4">Ready to get started?</h3>
                <p className="text-base sm:text-lg mb-4 sm:mb-6">Browse thousands of equipment options available near you</p>
                <button
                  onClick={() => navigate('/')}
                  className="inline-flex items-center px-5 py-2.5 sm:px-6 sm:py-3 bg-white text-blue-600 rounded-lg sm:rounded-xl font-semibold hover:bg-blue-50 transition-colors shadow-lg text-sm sm:text-base"
                >
                  Browse Equipment
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 ml-2" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-12 sm:mb-16">
          <div className="text-center mb-8 sm:mb-12">
            <div className="inline-flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 bg-green-600 rounded-xl sm:rounded-2xl mb-3 sm:mb-4">
              <Store className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-slate-900 mb-3 sm:mb-4">Vendor Journey</h2>
            <p className="text-lg sm:text-xl text-slate-600 px-4">Start earning from your equipment in four simple steps</p>
          </div>

          <div className="relative">
            <div className="hidden lg:block absolute top-32 left-0 right-0 h-1 bg-gradient-to-r from-green-200 via-green-400 to-green-600" style={{ width: '85%', margin: '0 auto' }}></div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 relative">
              <div className="text-center">
                <div className="relative mb-4 sm:mb-6 inline-block">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 bg-gradient-to-br from-green-500 to-green-600 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <Upload className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-8 h-8 sm:w-10 sm:h-10 bg-white rounded-full flex items-center justify-center text-green-600 font-bold text-lg sm:text-xl shadow-md border-2 border-green-600">
                    1
                  </div>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2 sm:mb-3">Create Listing</h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed px-2">
                  Sign up and create your first listing. Add photos, set your pricing, define availability, and describe your equipment.
                </p>
              </div>

              <div className="text-center">
                <div className="relative mb-4 sm:mb-6 inline-block">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <MessageSquare className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-8 h-8 sm:w-10 sm:h-10 bg-white rounded-full flex items-center justify-center text-emerald-600 font-bold text-lg sm:text-xl shadow-md border-2 border-emerald-600">
                    2
                  </div>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2 sm:mb-3">Receive Bookings</h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed px-2">
                  Get notified when clients book your equipment. Review booking details and communicate through our secure messaging platform.
                </p>
              </div>

              <div className="text-center">
                <div className="relative mb-4 sm:mb-6 inline-block">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 bg-gradient-to-br from-green-600 to-green-700 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <Truck className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-8 h-8 sm:w-10 sm:h-10 bg-white rounded-full flex items-center justify-center text-green-700 font-bold text-lg sm:text-xl shadow-md border-2 border-green-700">
                    3
                  </div>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2 sm:mb-3">Deliver Equipment</h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed px-2">
                  Arrange delivery or pickup based on your preferences. Ensure equipment is in good condition and provide any necessary instructions.
                </p>
              </div>

              <div className="text-center">
                <div className="relative mb-4 sm:mb-6 inline-block">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 bg-gradient-to-br from-emerald-600 to-emerald-700 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <DollarSign className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-8 h-8 sm:w-10 sm:h-10 bg-white rounded-full flex items-center justify-center text-emerald-700 font-bold text-lg sm:text-xl shadow-md border-2 border-emerald-700">
                    4
                  </div>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2 sm:mb-3">Get Paid</h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed px-2">
                  Receive secure payments directly. Build your reputation with reviews and grow your equipment hire business with Hyro.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 sm:mt-12 relative overflow-hidden rounded-2xl sm:rounded-3xl shadow-xl">
            <img
              src="https://images.pexels.com/photos/1267338/pexels-photo-1267338.jpeg?auto=compress&cs=tinysrgb&w=1920"
              alt="Vendor managing equipment"
              className="w-full h-56 sm:h-64 object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-green-900/80 to-transparent flex items-center">
              <div className="max-w-xl mx-4 sm:mx-8 text-white">
                <h3 className="text-2xl sm:text-3xl font-bold mb-3 sm:mb-4">Start earning today</h3>
                <p className="text-base sm:text-lg mb-4 sm:mb-6">Turn your idle equipment into a profitable business</p>
                <button
                  onClick={() => navigate('/signup')}
                  className="inline-flex items-center px-5 py-2.5 sm:px-6 sm:py-3 bg-white text-green-600 rounded-lg sm:rounded-xl font-semibold hover:bg-green-50 transition-colors shadow-lg text-sm sm:text-base"
                >
                  List Your Equipment
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 ml-2" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-2xl sm:rounded-3xl p-6 sm:p-8 md:p-12 border border-slate-200">
          <div className="text-center mb-8 sm:mb-10">
            <div className="inline-flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 bg-slate-900 rounded-xl sm:rounded-2xl mb-3 sm:mb-4">
              <Star className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-slate-900 mb-3 sm:mb-4">Why Choose Hyro?</h2>
          </div>

          <div className="grid sm:grid-cols-3 gap-6 sm:gap-8">
            <div className="text-center">
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-blue-600 rounded-xl sm:rounded-2xl flex items-center justify-center mx-auto mb-3 sm:mb-4">
                <CheckCircle className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2 sm:mb-3">Verified Listings</h3>
              <p className="text-sm sm:text-base text-slate-600 px-2">All equipment and vendors are verified for quality and reliability</p>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-green-600 rounded-xl sm:rounded-2xl flex items-center justify-center mx-auto mb-3 sm:mb-4">
                <MessageSquare className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2 sm:mb-3">Direct Communication</h3>
              <p className="text-sm sm:text-base text-slate-600 px-2">Chat directly with vendors to clarify details and coordinate logistics</p>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-cyan-600 rounded-xl sm:rounded-2xl flex items-center justify-center mx-auto mb-3 sm:mb-4">
                <Star className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-2 sm:mb-3">Trusted Reviews</h3>
              <p className="text-sm sm:text-base text-slate-600 px-2">Read real reviews from verified users to make informed decisions</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
 