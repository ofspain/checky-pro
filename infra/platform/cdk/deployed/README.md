# Deployed templates

`<stack>.template.json` here is the template as last deployed. The deploy procedure writes it, from task 11
onward, in the same commit that records the deploy, and nothing else does. CI's replacement guard
(`tools/cdk_guard.sh`) diffs each synthesized stack against its copy; a stack without one has never been deployed,
so nothing in it can be replaced. Until the first deploy this directory holds only this file.
