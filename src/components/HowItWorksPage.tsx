import { Search, Calendar, Truck, CheckCircle, Upload, MessageSquare, DollarSign, Star, ArrowRight, User, Store } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';

export default function HowItWorksPage() {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-white">
      <div className="relative h-[500px] bg-gradient-to-br from-blue-600 via-cyan-600 to-blue-700 overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <img
            src="https://images.pexels.com/photos/416405/pexels-photo-416405.jpeg?auto=compress&cs=tinysrgb&w=1920"
            alt="How it works"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="relative max-w-6xl mx-auto px-4 h-full flex flex-col justify-center items-center text-center">
          <h1 className="text-5xl md:text-7xl font-bold text-white tracking-tight mb-6">
            How It Works
          </h1>
          <p className="text-xl md:text-2xl text-blue-100 max-w-3xl">
            Simple, transparent, and efficient equipment hire for everyone
          </p>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-white to-transparent"></div>
      </div>

      <div className="max-w-7xl mx-auto px-4 -mt-12 relative z-10 pb-16">
        <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 p-8 md:p-12 mb-16">
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-bold text-slate-900 mb-4">
              Two Simple Journeys
            </h2>
            <p className="text-xl text-slate-600 max-w-3xl mx-auto">
              Whether you're looking to hire equipment or list your gear, Hyro makes it effortless
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-8">
            <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-2xl p-6 border-2 border-blue-200">
              <div className="flex items-center mb-6">
                <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mr-4">
                  <User className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-2xl font-bold text-slate-900">For Clients</h3>
              </div>
              <p className="text-slate-700 mb-4">Find and hire the equipment you need in minutes</p>
            </div>

            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl p-6 border-2 border-green-200">
              <div className="flex items-center mb-6">
                <div className="w-12 h-12 bg-green-600 rounded-xl flex items-center justify-center mr-4">
                  <Store className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-2xl font-bold text-slate-900">For Vendors</h3>
              </div>
              <p className="text-slate-700 mb-4">List your equipment and start earning today</p>
            </div>
          </div>
        </div>

        <div className="mb-20">
          <div className="text-center mb-12">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-2xl mb-4">
              <User className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-slate-900 mb-4">Client Journey</h2>
            <p className="text-xl text-slate-600">Hire equipment in four simple steps</p>
          </div>

          <div className="relative">
            <div className="hidden lg:block absolute top-32 left-0 right-0 h-1 bg-gradient-to-r from-blue-200 via-blue-400 to-blue-600" style={{ width: '85%', margin: '0 auto' }}></div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 relative">
              <div className="text-center">
                <div className="relative mb-6 inline-block">
                  <div className="w-32 h-32 bg-gradient-to-br from-blue-500 to-blue-600 rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <Search className="w-16 h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-10 h-10 bg-white rounded-full flex items-center justify-center text-blue-600 font-bold text-xl shadow-md border-2 border-blue-600">
                    1
                  </div>
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-3">Search & Browse</h3>
                <p className="text-slate-600 leading-relaxed">
                  Find the perfect equipment by searching categories, locations, or specific needs. Filter by price, availability, and ratings.
                </p>
              </div>

              <div className="text-center">
                <div className="relative mb-6 inline-block">
                  <div className="w-32 h-32 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <Calendar className="w-16 h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-10 h-10 bg-white rounded-full flex items-center justify-center text-cyan-600 font-bold text-xl shadow-md border-2 border-cyan-600">
                    2
                  </div>
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-3">Select Dates</h3>
                <p className="text-slate-600 leading-relaxed">
                  Choose your rental period with our intuitive calendar. See real-time availability and instant pricing for your selected dates.
                </p>
              </div>

              <div className="text-center">
                <div className="relative mb-6 inline-block">
                  <div className="w-32 h-32 bg-gradient-to-br from-blue-600 to-blue-700 rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <CheckCircle className="w-16 h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-10 h-10 bg-white rounded-full flex items-center justify-center text-blue-700 font-bold text-xl shadow-md border-2 border-blue-700">
                    3
                  </div>
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-3">Book & Pay</h3>
                <p className="text-slate-600 leading-relaxed">
                  Secure checkout with multiple payment options. Get instant confirmation and connect with your vendor through our messaging system.
                </p>
              </div>

              <div className="text-center">
                <div className="relative mb-6 inline-block">
                  <div className="w-32 h-32 bg-gradient-to-br from-cyan-600 to-cyan-700 rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <Truck className="w-16 h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-10 h-10 bg-white rounded-full flex items-center justify-center text-cyan-700 font-bold text-xl shadow-md border-2 border-cyan-700">
                    4
                  </div>
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-3">Receive & Use</h3>
                <p className="text-slate-600 leading-relaxed">
                  Get your equipment delivered or arrange pickup. Use it for your project, then return it. Leave a review to help others.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-12 relative overflow-hidden rounded-3xl shadow-xl">
            <img
              src="https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=1920"
              alt="Client using equipment"
              className="w-full h-64 object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-blue-900/80 to-transparent flex items-center">
              <div className="max-w-xl mx-8 text-white">
                <h3 className="text-3xl font-bold mb-4">Ready to get started?</h3>
                <p className="text-lg mb-6">Browse thousands of equipment options available near you</p>
                <button
                  onClick={() => navigate('/')}
                  className="inline-flex items-center px-6 py-3 bg-white text-blue-600 rounded-xl font-semibold hover:bg-blue-50 transition-colors shadow-lg"
                >
                  Browse Equipment
                  <ArrowRight className="w-5 h-5 ml-2" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-16">
          <div className="text-center mb-12">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-green-600 rounded-2xl mb-4">
              <Store className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-slate-900 mb-4">Vendor Journey</h2>
            <p className="text-xl text-slate-600">Start earning from your equipment in four simple steps</p>
          </div>

          <div className="relative">
            <div className="hidden lg:block absolute top-32 left-0 right-0 h-1 bg-gradient-to-r from-green-200 via-green-400 to-green-600" style={{ width: '85%', margin: '0 auto' }}></div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 relative">
              <div className="text-center">
                <div className="relative mb-6 inline-block">
                  <div className="w-32 h-32 bg-gradient-to-br from-green-500 to-green-600 rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <Upload className="w-16 h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-10 h-10 bg-white rounded-full flex items-center justify-center text-green-600 font-bold text-xl shadow-md border-2 border-green-600">
                    1
                  </div>
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-3">Create Listing</h3>
                <p className="text-slate-600 leading-relaxed">
                  Sign up and create your first listing. Add photos, set your pricing, define availability, and describe your equipment.
                </p>
              </div>

              <div className="text-center">
                <div className="relative mb-6 inline-block">
                  <div className="w-32 h-32 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <MessageSquare className="w-16 h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-10 h-10 bg-white rounded-full flex items-center justify-center text-emerald-600 font-bold text-xl shadow-md border-2 border-emerald-600">
                    2
                  </div>
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-3">Receive Bookings</h3>
                <p className="text-slate-600 leading-relaxed">
                  Get notified when clients book your equipment. Review booking details and communicate through our secure messaging platform.
                </p>
              </div>

              <div className="text-center">
                <div className="relative mb-6 inline-block">
                  <div className="w-32 h-32 bg-gradient-to-br from-green-600 to-green-700 rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <Truck className="w-16 h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-10 h-10 bg-white rounded-full flex items-center justify-center text-green-700 font-bold text-xl shadow-md border-2 border-green-700">
                    3
                  </div>
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-3">Deliver Equipment</h3>
                <p className="text-slate-600 leading-relaxed">
                  Arrange delivery or pickup based on your preferences. Ensure equipment is in good condition and provide any necessary instructions.
                </p>
              </div>

              <div className="text-center">
                <div className="relative mb-6 inline-block">
                  <div className="w-32 h-32 bg-gradient-to-br from-emerald-600 to-emerald-700 rounded-3xl flex items-center justify-center mx-auto shadow-lg transform hover:scale-105 transition-transform">
                    <DollarSign className="w-16 h-16 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-10 h-10 bg-white rounded-full flex items-center justify-center text-emerald-700 font-bold text-xl shadow-md border-2 border-emerald-700">
                    4
                  </div>
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-3">Get Paid</h3>
                <p className="text-slate-600 leading-relaxed">
                  Receive secure payments directly. Build your reputation with reviews and grow your equipment hire business with Hyro.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-12 relative overflow-hidden rounded-3xl shadow-xl">
            <img
              src="https://images.pexels.com/photos/1267338/pexels-photo-1267338.jpeg?auto=compress&cs=tinysrgb&w=1920"
              alt="Vendor managing equipment"
              className="w-full h-64 object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-green-900/80 to-transparent flex items-center">
              <div className="max-w-xl mx-8 text-white">
                <h3 className="text-3xl font-bold mb-4">Start earning today</h3>
                <p className="text-lg mb-6">Turn your idle equipment into a profitable business</p>
                <button
                  onClick={() => navigate('/signup')}
                  className="inline-flex items-center px-6 py-3 bg-white text-green-600 rounded-xl font-semibold hover:bg-green-50 transition-colors shadow-lg"
                >
                  List Your Equipment
                  <ArrowRight className="w-5 h-5 ml-2" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-3xl p-8 md:p-12 border border-slate-200">
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-slate-900 rounded-2xl mb-4">
              <Star className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-slate-900 mb-4">Why Choose Hyro?</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Verified Listings</h3>
              <p className="text-slate-600">All equipment and vendors are verified for quality and reliability</p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-green-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <MessageSquare className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Direct Communication</h3>
              <p className="text-slate-600">Chat directly with vendors to clarify details and coordinate logistics</p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-cyan-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Star className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Trusted Reviews</h3>
              <p className="text-slate-600">Read real reviews from verified users to make informed decisions</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
