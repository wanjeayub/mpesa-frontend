import React, { useState } from 'react';
import axios from 'axios';
import './App.css';

// Backend API base URL
const API_BASE_URL = 'http://localhost:5000/api';

function App() {
  const [formData, setFormData] = useState({
    phone: '',
    amount: '',
    accountRef: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [transactionStatus, setTransactionStatus] = useState(null);
  const [checkoutRequestId, setCheckoutRequestId] = useState('');

  // Handle input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Initiate M-Pesa payment
  const initiatePayment = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setTransactionStatus(null);

    try {
      const response = await axios.post(`${API_BASE_URL}/mpesa/stk-push`, formData);
      
      if (response.data.success) {
        setMessage('Payment request sent! Check your phone to complete the payment.');
        setCheckoutRequestId(response.data.checkoutRequestId);
        
        // Start polling for transaction status
        pollTransactionStatus(response.data.checkoutRequestId);
      } else {
        setMessage('Failed to initiate payment. Please try again.');
      }
    } catch (error) {
      console.error('Payment error:', error);
      setMessage(
        error.response?.data?.error || 
        'An error occurred while initiating payment. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Poll for transaction status
  const pollTransactionStatus = async (requestId) => {
    const maxAttempts = 30; // Poll for 5 minutes (10-second intervals)
    let attempts = 0;

    const poll = async () => {
      try {
        const response = await axios.post(`${API_BASE_URL}/mpesa/transaction-status`, {
          checkoutRequestId: requestId
        });

        // Check if we have a definitive result
        if (response.data.ResultCode === 0) {
          setTransactionStatus('completed');
          setMessage('Payment completed successfully!');
          clearInterval(intervalId);
        } else if (response.data.ResultCode !== 1032) { // 1032 means still processing
          setTransactionStatus('failed');
          setMessage(`Payment failed: ${response.data.ResultDesc}`);
          clearInterval(intervalId);
        }

        attempts++;
        if (attempts >= maxAttempts) {
          setMessage('Payment timeout. Please check your phone or try again.');
          clearInterval(intervalId);
        }
      } catch (error) {
        console.error('Status check error:', error);
        attempts++;
      }
    };

    const intervalId = setInterval(poll, 10000); // Check every 10 seconds
    poll(); // Initial check
  };

  // Check transaction status manually
  const checkStatus = async () => {
    if (!checkoutRequestId) return;

    try {
      const response = await axios.get(`${API_BASE_URL}/transactions/${checkoutRequestId}`);
      setTransactionStatus(response.data.status);
      
      if (response.data.status === 'completed') {
        setMessage('Payment completed successfully!');
      } else if (response.data.status === 'failed') {
        setMessage(`Payment failed: ${response.data.errorMessage || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Status check error:', error);
      setMessage('Failed to check transaction status.');
    }
  };

  return (
    <div className="app">
      <div className="payment-container">
        <h1>M-Pesa Payment Gateway</h1>
        <p className="subtitle">Make secure payments via M-Pesa</p>

        {/* Payment Form */}
        <form onSubmit={initiatePayment} className="payment-form">
          <div className="form-group">
            <label htmlFor="phone">Phone Number:</label>
            <input
              type="tel"
              id="phone"
              name="phone"
              value={formData.phone}
              onChange={handleInputChange}
              placeholder="e.g., 0712345678"
              required
              pattern="[0-9]{10,12}"
              title="Enter a valid Kenyan phone number"
            />
            <small>Format: 0712345678 or 254712345678</small>
          </div>

          <div className="form-group">
            <label htmlFor="amount">Amount (KES):</label>
            <input
              type="number"
              id="amount"
              name="amount"
              value={formData.amount}
              onChange={handleInputChange}
              placeholder="e.g., 100"
              min="1"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="accountRef">Account Reference:</label>
            <input
              type="text"
              id="accountRef"
              name="accountRef"
              value={formData.accountRef}
              onChange={handleInputChange}
              placeholder="e.g., Order #123"
              required
            />
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className={`pay-button ${loading ? 'loading' : ''}`}
          >
            {loading ? 'Processing...' : 'Pay with M-Pesa'}
          </button>
        </form>

        {/* Status Messages */}
        {message && (
          <div className={`message ${transactionStatus === 'completed' ? 'success' : transactionStatus === 'failed' ? 'error' : 'info'}`}>
            {message}
          </div>
        )}

        {/* Transaction Status Check */}
        {checkoutRequestId && (
          <div className="status-check">
            <p>Transaction ID: <code>{checkoutRequestId}</code></p>
            <button onClick={checkStatus} className="status-button">
              Check Status
            </button>
          </div>
        )}

        {/* Instructions */}
        <div className="instructions">
          <h3>How to Pay:</h3>
          <ol>
            <li>Enter your M-Pesa registered phone number</li>
            <li>Enter the amount you wish to pay</li>
            <li>Click "Pay with M-Pesa"</li>
            <li>Check your phone for STK Push prompt</li>
            <li>Enter your M-Pesa PIN to complete payment</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

export default App;