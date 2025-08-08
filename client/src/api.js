import axios from 'axios'

export const fetchScores = async () => {
  const { data } = await axios.get('/api/scores?top=10')
  return data
}

export const postScore = async (name, score) => {
  const { data } = await axios.post('/api/scores', { name, score })
  return data
}
