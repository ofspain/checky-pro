# Ansible

The hosts (spec/infra L4): OS baseline, containerd, kubeadm, etcd snapshots, the API proxy, node lifecycle.
Reached over SSM, never SSH. Roles arrive in T12–T16 under `roles/`, each with its own Molecule scenario
(`roles/<role>/molecule/`). CI runs every scenario it finds, and a second converge must report no change.
`playbooks/ping.yml` and `molecule/default/` are T02's stubs that keep the lint and Molecule jobs real until then.
Variables come from `generated/<env>/group_vars/all.yml`, rendered from the config; the inventory is generated from
stack outputs (T12).
