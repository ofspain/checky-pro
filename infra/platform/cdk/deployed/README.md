# Deployed templates

`<stack>.template.json` here is the template as last deployed. The deploy procedure writes it, from task 11
onward, in the same commit that records the deploy, and nothing else does. CI's replacement guard
(`tools/cdk_guard.sh`) diffs each synthesized stack against its copy; a stack without one has never been deployed,
so nothing in it can be replaced. Until the first deploy this directory holds only this file.

Deleting a copy makes the guard treat that stack as never deployed. When task 11 commits the first copies, it also
adds the list of stacks that must have one, and the guard fails if a listed copy is missing (Kimi T5-IR07).
