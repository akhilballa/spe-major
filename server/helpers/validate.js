// Request values must be plain strings. An object such as { "$ne": null } would
// otherwise reach MongoDB as a query operator.
const isText = (value) => typeof value === 'string' && value.trim() !== ''

const isOptionalUrl = (value) =>
    value === undefined || value === '' || (typeof value === 'string' && /^https?:\/\//i.test(value))

module.exports = { isText, isOptionalUrl }
