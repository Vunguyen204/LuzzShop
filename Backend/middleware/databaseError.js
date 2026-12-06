function sendDatabaseError(res, message, includeError = false) {
  return res.status(500).json(includeError ? { message, error: "DATABASE_ERROR" } : { message });
}

module.exports = { sendDatabaseError };
