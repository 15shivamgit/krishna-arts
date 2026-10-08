export function notFound(req, res) {
  res.status(404).json({ success: false, data: null, message: 'Route not found' })
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  console.error(err)
  res.status(err.status || 500).json({ success: false, data: null, message: err.status ? err.message : 'Server error' })
}
