const url = `https://api.cloudinary.com/v1_1/${process.env.REACT_APP_CLOUDINARY_CLOUD_NAME}/auto/upload`

// Uploads a file and returns its https address. Throws if the upload fails.
const uploadFile = async (file) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('upload_preset', 'chat-app-file')

    const response = await fetch(url, { method: 'post', body: formData })
    const data = await response.json()

    if (!response.ok) {
        throw new Error(data?.error?.message || 'Upload failed')
    }

    return data.secure_url
}

export default uploadFile
