import React, { useState } from 'react';
import { Upload, FileText, Database, User, LogOut, Download, AlertCircle, CheckCircle, Loader, Home, Activity, Clock, FolderOpen, UserPlus } from 'lucide-react';

const WinForensics = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showSignUp, setShowSignUp] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [currentUser, setCurrentUser] = useState('');
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState(null);
  const [processingHistory, setProcessingHistory] = useState([]);
  const [selectedArtifacts, setSelectedArtifacts] = useState({
    mft: true,
    logfile: true,
    i30: true,
    usnjrnl: true,
    j: true,
    max: true,
    objid: true,
    o: true
  });

  const artifactDescriptions = {
    mft: { name: '$MFT', desc: 'Master File Table - Complete file system records' },
    logfile: { name: '$LogFile', desc: 'Transaction logs and recovery information' },
    i30: { name: '$I30', desc: 'Directory index entries and timestamps' },
    usnjrnl: { name: '$UsnJrnl', desc: 'Update Sequence Number Journal' },
    j: { name: '$J', desc: 'Journal data streams' },
    max: { name: '$Max', desc: 'Maximum value records' },
    objid: { name: '$ObjId', desc: 'Object identifiers' },
    o: { name: '$O', desc: 'Orphaned files and entries' }
  };

  const handleLogin = async () => {
  setErrorMessage('');
  
  if (!username || !password) {
    setErrorMessage('Please enter both username and password');
    return;
  }

  try {
    const response = await fetch('http://localhost:5000/api/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username, password }),
    });

    const data = await response.json();

    if (response.ok && data.success) {
      setCurrentUser(username);
      setIsLoggedIn(true);
      setCurrentPage('dashboard');
      setErrorMessage('');
    } else {
      setErrorMessage(data.error || 'Invalid credentials');
    }
  } catch (error) {
    console.error('Login error:', error);
    setErrorMessage('Could not connect to server. Make sure backend is running.');
  }
};


const handleSignUp = async () => {
  setErrorMessage('');
  setSuccessMessage('');
  
  if (!username || !password || !confirmPassword) {
    setErrorMessage('Username, password, and confirm password are required');
    return;
  }

  if (username.length < 3) {
    setErrorMessage('Username must be at least 3 characters');
    return;
  }

  if (password.length < 6) {
    setErrorMessage('Password must be at least 6 characters');
    return;
  }

  if (password !== confirmPassword) {
    setErrorMessage('Passwords do not match');
    return;
  }

  try {
    const response = await fetch('http://localhost:5000/api/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username,
        password,
        full_name: fullName,
        email,
        organization
      }),
    });

    const data = await response.json();

    if (response.ok && data.success) {
      setSuccessMessage('Registration successful! Please login.');
      setErrorMessage('');
      
      setPassword('');
      setConfirmPassword('');
      setFullName('');
      setEmail('');
      setOrganization('');
      
      setTimeout(() => {
        setShowSignUp(false);
        setSuccessMessage('');
      }, 2000);
    } else {
      setErrorMessage(data.error || 'Registration failed');
    }
  } catch (error) {
    console.error('Registration error:', error);
    setErrorMessage('Could not connect to server. Make sure backend is running.');
  }
};

  const handleLogout = () => {
    setIsLoggedIn(false);
    setCurrentUser('');
    setUsername('');
    setPassword('');
    setUploadedFile(null);
    setResults(null);
    setCurrentPage('dashboard');
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file && file.name.endsWith('.raw')) {
      setUploadedFile(file);
      setResults(null);
    }
  };

  const handleArtifactToggle = (artifact) => {
    setSelectedArtifacts(prev => ({
      ...prev,
      [artifact]: !prev[artifact]
    }));
  };

  const handleSelectAll = () => {
    const allSelected = Object.values(selectedArtifacts).every(v => v);
    const newState = {};
    Object.keys(selectedArtifacts).forEach(key => {
      newState[key] = !allSelected;
    });
    setSelectedArtifacts(newState);
  };

  const handleProcess = async () => {
    if (!uploadedFile) return;
    
    setProcessing(true);
    
    setTimeout(() => {
      const selectedCount = Object.values(selectedArtifacts).filter(v => v).length;
      const newResult = {
        id: Date.now(),
        filename: uploadedFile.name,
        binFile: 'extracted_data.bin',
        csvFiles: Object.keys(selectedArtifacts)
          .filter(key => selectedArtifacts[key])
          .map(artifact => `${artifactDescriptions[artifact].name}_parsed.csv`),
        timestamp: new Date().toISOString(),
        user: currentUser,
        artifactCount: selectedCount,
        size: uploadedFile.size
      };
      
      setResults(newResult);
      setProcessingHistory(prev => [newResult, ...prev]);
      setProcessing(false);
    }, 3000);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleLogin();
    }
  };

  const selectedCount = Object.values(selectedArtifacts).filter(v => v).length;
  const allSelected = selectedCount === Object.keys(selectedArtifacts).length;

if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 via-stone-50 to-amber-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl p-8 w-full max-w-md border border-stone-200">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-amber-100 rounded-full mb-4">
              <Database className="w-8 h-8 text-amber-800" />
            </div>
            <h1 className="text-3xl font-serif text-stone-800 mb-2">WinForensics</h1>
            <p className="text-stone-600 text-sm">Windows Disk Image Forensics Tool</p>
          </div>

          {errorMessage && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded text-green-700 text-sm">
              {successMessage}
            </div>
          )}
          
          {showSignUp ? (
            <div className="space-y-4">
              <h2 className="text-xl font-serif text-stone-800 text-center mb-4">Create Account</h2>
              
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1">Username *</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Choose a username (min 3 characters)"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Your full name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="your.email@example.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1">Organization</label>
                <input
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Your organization or company"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1">Password *</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Min 6 characters"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1">Confirm Password *</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Re-enter password"
                />
              </div>
              
              <button
                onClick={handleSignUp}
                className="w-full bg-amber-800 text-white py-2 rounded hover:bg-amber-900 transition-colors font-medium"
              >
                Sign Up
              </button>

              <button
                onClick={() => {
                  setShowSignUp(false);
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
                className="w-full bg-stone-100 text-stone-700 py-2 rounded hover:bg-stone-200 transition-colors font-medium"
              >
                Back to Login
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onKeyPress={handleKeyPress}
                  className="w-full px-3 py-2 border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Enter username"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyPress={handleKeyPress}
                  className="w-full px-3 py-2 border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
                  placeholder="Enter password"
                />
              </div>
              
              <button
                onClick={handleLogin}
                className="w-full bg-amber-800 text-white py-2 rounded hover:bg-amber-900 transition-colors font-medium"
              >
                Sign In
              </button>

              <button
                onClick={() => {
                  setShowSignUp(true);
                  setErrorMessage('');
                  setPassword('');
                }}
                className="w-full bg-stone-100 text-stone-700 py-2 rounded hover:bg-stone-200 transition-colors font-medium flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                Create New Account
              </button>
            </div>
          )}
          
          <p className="text-xs text-stone-500 text-center mt-6">
            Access is logged for security and audit purposes
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-stone-50 to-amber-100">
      {/* Header */}
      <header className="bg-white border-b border-stone-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Database className="w-8 h-8 text-amber-800" />
            <div>
              <h1 className="text-2xl font-serif text-stone-800">WinForensics</h1>
              <p className="text-xs text-stone-500">Disk Image Analysis Suite</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-stone-700">
              <User className="w-5 h-5" />
              <span className="text-sm font-medium">{currentUser}</span>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-stone-100 hover:bg-stone-200 rounded transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>

        {/* Navigation */}
        <div className="max-w-7xl mx-auto px-4 border-t border-stone-200">
          <nav className="flex gap-1">
            <button
              onClick={() => setCurrentPage('dashboard')}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
                currentPage === 'dashboard'
                  ? 'text-amber-800 border-b-2 border-amber-800'
                  : 'text-stone-600 hover:text-stone-800'
              }`}
            >
              <Home className="w-4 h-4" />
              Dashboard
            </button>
            <button
              onClick={() => setCurrentPage('process')}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
                currentPage === 'process'
                  ? 'text-amber-800 border-b-2 border-amber-800'
                  : 'text-stone-600 hover:text-stone-800'
              }`}
            >
              <Activity className="w-4 h-4" />
              Process Image
            </button>
            <button
              onClick={() => setCurrentPage('history')}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
                currentPage === 'history'
                  ? 'text-amber-800 border-b-2 border-amber-800'
                  : 'text-stone-600 hover:text-stone-800'
              }`}
            >
              <Clock className="w-4 h-4" />
              History
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {currentPage === 'dashboard' && (
          <div className="space-y-6">
            {/* Welcome Section */}
            <div className="bg-white rounded-lg shadow-md border border-stone-200 p-6">
              <h2 className="text-2xl font-serif text-stone-800 mb-2">
                Welcome back, {currentUser}
              </h2>
              <p className="text-stone-600">
                Ready to analyze Windows disk images and extract forensic artifacts.
              </p>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white rounded-lg shadow-md border border-stone-200 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-stone-600 mb-1">Total Processed</p>
                    <p className="text-2xl font-bold text-amber-800">{processingHistory.length}</p>
                  </div>
                  <FolderOpen className="w-8 h-8 text-amber-600 opacity-50" />
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-md border border-stone-200 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-stone-600 mb-1">Artifacts Parsed</p>
                    <p className="text-2xl font-bold text-amber-800">
                      {processingHistory.reduce((acc, item) => acc + item.artifactCount, 0)}
                    </p>
                  </div>
                  <Database className="w-8 h-8 text-amber-600 opacity-50" />
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-md border border-stone-200 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-stone-600 mb-1">Files Extracted</p>
                    <p className="text-2xl font-bold text-amber-800">
                      {processingHistory.reduce((acc, item) => acc + item.csvFiles.length + 1, 0)}
                    </p>
                  </div>
                  <FileText className="w-8 h-8 text-amber-600 opacity-50" />
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-md border border-stone-200 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-stone-600 mb-1">Success Rate</p>
                    <p className="text-2xl font-bold text-green-600">100%</p>
                  </div>
                  <CheckCircle className="w-8 h-8 text-green-600 opacity-50" />
                </div>
              </div>
            </div>

            {/* Recent Activity */}
            <div className="bg-white rounded-lg shadow-md border border-stone-200 p-6">
              <h3 className="text-lg font-serif text-stone-800 mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5" />
                Recent Activity
              </h3>
              
              {processingHistory.length === 0 ? (
                <div className="text-center py-12">
                  <Activity className="w-12 h-12 text-stone-300 mx-auto mb-3" />
                  <p className="text-stone-500">No processing history yet</p>
                  <button
                    onClick={() => setCurrentPage('process')}
                    className="mt-4 px-6 py-2 bg-amber-800 text-white rounded hover:bg-amber-900 transition-colors"
                  >
                    Process Your First Image
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {processingHistory.slice(0, 5).map((item) => (
                    <div key={item.id} className="flex items-center justify-between p-4 bg-stone-50 rounded border border-stone-200">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-amber-100 rounded flex items-center justify-center">
                          <FileText className="w-5 h-5 text-amber-800" />
                        </div>
                        <div>
                          <p className="font-medium text-stone-800">{item.filename}</p>
                          <p className="text-xs text-stone-500">
                            {new Date(item.timestamp).toLocaleString()} • {item.artifactCount} artifacts
                          </p>
                        </div>
                      </div>
                      <CheckCircle className="w-5 h-5 text-green-600" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                onClick={() => setCurrentPage('process')}
                className="bg-amber-800 text-white p-6 rounded-lg hover:bg-amber-900 transition-colors text-left"
              >
                <Upload className="w-8 h-8 mb-3" />
                <h3 className="text-lg font-serif mb-1">Process New Image</h3>
                <p className="text-sm opacity-90">Upload and analyze a disk image</p>
              </button>

              <button
                onClick={() => setCurrentPage('history')}
                className="bg-stone-700 text-white p-6 rounded-lg hover:bg-stone-800 transition-colors text-left"
              >
                <Clock className="w-8 h-8 mb-3" />
                <h3 className="text-lg font-serif mb-1">View History</h3>
                <p className="text-sm opacity-90">Access previous analyses</p>
              </button>
            </div>
          </div>
        )}

        {currentPage === 'process' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Upload & Process Section */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white rounded-lg shadow-md border border-stone-200 p-6">
                <h2 className="text-xl font-serif text-stone-800 mb-4 flex items-center gap-2">
                  <Upload className="w-5 h-5" />
                  Disk Image Upload
                </h2>
                
                <div className="border-2 border-dashed border-stone-300 rounded-lg p-8 text-center hover:border-amber-500 transition-colors">
                  <input
                    type="file"
                    accept=".raw"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <FileText className="w-12 h-12 text-stone-400 mx-auto mb-3" />
                    <p className="text-stone-700 font-medium mb-1">
                      {uploadedFile ? uploadedFile.name : 'Click to upload .raw disk image'}
                    </p>
                    <p className="text-sm text-stone-500">
                      {uploadedFile ? `Size: ${(uploadedFile.size / 1024 / 1024).toFixed(2)} MB` : 'Supports .raw format'}
                    </p>
                  </label>
                </div>
              </div>

              {uploadedFile && (
                <div className="bg-white rounded-lg shadow-md border border-stone-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-serif text-stone-800">Select Artifacts to Parse</h3>
                    <button
                      onClick={handleSelectAll}
                      className="px-4 py-2 text-sm bg-amber-100 text-amber-800 rounded hover:bg-amber-200 transition-colors font-medium"
                    >
                      {allSelected ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {Object.keys(selectedArtifacts).map(artifact => (
                      <label 
                        key={artifact}
                        className={`flex items-start gap-3 p-4 rounded border-2 cursor-pointer transition-all ${
                          selectedArtifacts[artifact]
                            ? 'border-amber-500 bg-amber-50'
                            : 'border-stone-200 bg-white hover:border-stone-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedArtifacts[artifact]}
                          onChange={() => handleArtifactToggle(artifact)}
                          className="mt-1 w-4 h-4 text-amber-800 rounded"
                        />
                        <div className="flex-1">
                          <span className="font-mono font-medium text-stone-800 block">
                            {artifactDescriptions[artifact].name}
                          </span>
                          <span className="text-xs text-stone-600">
                            {artifactDescriptions[artifact].desc}
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>

                  <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded">
                    <p className="text-sm text-blue-800">
                      <strong>{selectedCount}</strong> artifact{selectedCount !== 1 ? 's' : ''} selected for parsing
                    </p>
                  </div>
                </div>
              )}

              {uploadedFile && (
                <button
                  onClick={handleProcess}
                  disabled={processing || selectedCount === 0}
                  className={`w-full py-4 rounded-lg font-medium text-lg transition-colors ${
                    uploadedFile && !processing && selectedCount > 0
                      ? 'bg-amber-800 text-white hover:bg-amber-900'
                      : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                  }`}
                >
                  {processing ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader className="w-5 h-5 animate-spin" />
                      Processing {selectedCount} Artifact{selectedCount !== 1 ? 's' : ''}...
                    </span>
                  ) : (
                    `Process Image (${selectedCount} artifact${selectedCount !== 1 ? 's' : ''})`
                  )}
                </button>
              )}
            </div>

            {/* Info & Results Panel */}
            <div className="space-y-6">
              <div className="bg-white rounded-lg shadow-md border border-stone-200 p-6">
                <h3 className="text-lg font-serif text-stone-800 mb-3 flex items-center gap-2">
                  <AlertCircle className="w-5 h-5" />
                  Artifact Information
                </h3>
                <div className="space-y-3 text-sm">
                  <div className="p-3 bg-stone-50 rounded">
                    <p className="font-medium text-stone-800 mb-1">What gets extracted?</p>
                    <ul className="text-stone-600 space-y-1 text-xs">
                      <li>• Binary file (.bin) - Raw data</li>
                      <li>• CSV files - Parsed records</li>
                      <li>• Metadata and timestamps</li>
                      <li>• File system structures</li>
                    </ul>
                  </div>
                  <div className="p-3 bg-stone-50 rounded">
                    <p className="font-medium text-stone-800 mb-1">Processing Time</p>
                    <p className="text-stone-600 text-xs">
                      Varies by image size. Typical: 2-5 minutes per GB
                    </p>
                  </div>
                </div>
              </div>

              {results && (
                <div className="bg-green-50 rounded-lg shadow-md border border-green-200 p-6">
                  <h3 className="text-lg font-serif text-green-900 mb-3 flex items-center gap-2">
                    <CheckCircle className="w-5 h-5" />
                    Processing Complete
                  </h3>
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs text-green-700 font-medium mb-2">Binary Output:</p>
                      <button className="w-full text-left px-3 py-2 bg-white border border-green-300 rounded text-sm hover:bg-green-50 transition-colors flex items-center justify-between">
                        <span className="font-mono text-green-900">{results.binFile}</span>
                        <Download className="w-4 h-4 text-green-700" />
                      </button>
                    </div>
                    
                    <div>
                      <p className="text-xs text-green-700 font-medium mb-2">CSV Outputs ({results.csvFiles.length}):</p>
                      <div className="space-y-1 max-h-48 overflow-y-auto">
                        {results.csvFiles.map((file, idx) => (
                          <button key={idx} className="w-full text-left px-3 py-2 bg-white border border-green-300 rounded text-sm hover:bg-green-50 transition-colors flex items-center justify-between">
                            <span className="font-mono text-green-900 text-xs">{file}</span>
                            <Download className="w-4 h-4 text-green-700" />
                          </button>
                        ))}
                      </div>
                    </div>
                    
                    <div className="pt-2 border-t border-green-200">
                      <p className="text-xs text-green-700">
                        Processed by: <span className="font-medium">{results.user}</span>
                      </p>
                      <p className="text-xs text-green-700">
                        Time: <span className="font-medium">{new Date(results.timestamp).toLocaleString()}</span>
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {currentPage === 'history' && (
          <div className="bg-white rounded-lg shadow-md border border-stone-200 p-6">
            <h2 className="text-xl font-serif text-stone-800 mb-6 flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Processing History
            </h2>
            
            {processingHistory.length === 0 ? (
              <div className="text-center py-12">
                <Clock className="w-16 h-16 text-stone-300 mx-auto mb-4" />
                <p className="text-stone-500 mb-2">No processing history available</p>
                <p className="text-sm text-stone-400 mb-6">
                  Process your first disk image to see results here
                </p>
                <button
                  onClick={() => setCurrentPage('process')}
                  className="px-6 py-2 bg-amber-800 text-white rounded hover:bg-amber-900 transition-colors"
                >
                  Process Image
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {processingHistory.map((item) => (
                  <div key={item.id} className="border border-stone-200 rounded-lg p-4 hover:border-amber-500 transition-colors">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-amber-100 rounded flex items-center justify-center">
                          <FileText className="w-6 h-6 text-amber-800" />
                        </div>
                        <div>
                          <p className="font-medium text-stone-800">{item.filename}</p>
                          <p className="text-xs text-stone-500">
                            {new Date(item.timestamp).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <span className="px-3 py-1 bg-green-100 text-green-800 text-xs font-medium rounded-full">
                        Complete
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-4 mb-3 text-sm">
                      <div>
                        <p className="text-stone-500 text-xs">Artifacts</p>
                        <p className="font-medium text-stone-800">{item.artifactCount}</p>
                      </div>
                      <div>
                        <p className="text-stone-500 text-xs">Files Generated</p>
                        <p className="font-medium text-stone-800">{item.csvFiles.length + 1}</p>
                      </div>
                      <div>
                        <p className="text-stone-500 text-xs">Size</p>
                        <p className="font-medium text-stone-800">{(item.size / 1024 / 1024).toFixed(1)} MB</p>
                      </div>
                    </div>
                    
                    <div className="flex gap-2">
                      <button className="flex-1 px-4 py-2 bg-amber-800 text-white text-sm rounded hover:bg-amber-900 transition-colors flex items-center justify-center gap-2">
                        <Download className="w-4 h-4" />
                        Download All
                      </button>
                      <button className="px-4 py-2 bg-stone-100 text-stone-700 text-sm rounded hover:bg-stone-200 transition-colors">
                        Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default WinForensics;
