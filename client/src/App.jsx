

function App() {
  return (
    <div className="min-h-screen bg-slate-50">

      <nav className="bg-white shadow-sm px-8 py-4">
        <h1 className="text-2xl font-bold text-blue-600">
          Sweety
        </h1>
        <p className="text-sm text-gray-500">
          Blood Glucose Tracker
        </p>
      </nav>

      <main className="max-w-5xl mx-auto p-8">

        <div className="bg-white rounded-xl shadow-sm p-8">

          <h2 className="text-3xl font-bold text-gray-800">
            Welcome to Sweety!
          </h2>

          <p className="text-gray-500 mt-3">
            Track your daily blood glucose readings
            and monitor your health.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-8">

            <div className="bg-blue-50 p-5 rounded-xl">
              <p className="text-gray-500">
                Highest Reading
              </p>
              <h3 className="text-2xl font-bold text-blue-600">
                -- mg/dl
              </h3>
            </div>

            <div className="bg-green-50 p-5 rounded-xl">
              <p className="text-gray-500">
                Lowest Reading
              </p>
              <h3 className="text-2xl font-bold text-green-600">
                -- mg/dl
              </h3>
            </div>

            <div className="bg-purple-50 p-5 rounded-xl">
              <p className="text-gray-500">
                Average Reading
              </p>
              <h3 className="text-2xl font-bold text-purple-600">
                -- mg/dl
              </h3>
            </div>

          </div>

        </div>

      </main>

    </div>
  );
}

export default App;