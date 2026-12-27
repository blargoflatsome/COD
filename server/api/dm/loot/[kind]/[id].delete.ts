// Delete one. Answers with all of them.
export default defineLootHandler((own, event) => own.remove(getRouterParam(event, 'id')!))
