export async function api(path, { token, method = 'GET', body } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  let data
  try { data = text ? JSON.parse(text) : null } catch { data = null }
  if (!response.ok) {
    const messages = {
      400: 'Vérifiez les informations saisies.',
      401: 'Identifiants invalides ou session expirée.',
      403: 'Vous ne disposez pas des droits nécessaires.',
      404: 'Ressource introuvable.',
      409: 'Ces informations sont déjà utilisées.',
      422: 'Aucun jeu de tests configuré pour ce challenge.',
      503: 'Service temporairement indisponible.',
    }
    throw new Error(messages[response.status] || `Erreur du service (${response.status}).`)
  }
  return data
}
