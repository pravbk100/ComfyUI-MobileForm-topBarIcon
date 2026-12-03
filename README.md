# ComfyUI MobileForm-topBarIcon

> [!WARNING]
> Since comfyui frontend keeps evolving, expect bugs and breaking changes.

This is a fork of [123jimin/ComfyUI-MobileForm](https://github.com/123jimin/ComfyUI-MobileForm). Since comfyui changed a lot on frontend and the icon was not appearing in the sidebar in new comfy versions, This fork puts the icon on top bar.

MobileForm is an extension for [ComfyUI](https://github.com/comfyanonymous/ComfyUI), providing simple form for any workflows, suitable for use on mobile phones.


## Changelog

### 2026-12-03
- New layout - 2 columns. Now supports toggle buttons, subgraphs, expandable text area, movable run and mobileForm button. its own image feed at the bottom.


## Example

A Sample workflow is available in the repo. and here is how the icon appears -

![Workflow](/screens/a.png)

A "mobile-friendly" form will be automatically created based on that workflow.

![Mobile UI](/screens/c.png)

Screenshot from a phone -

![Mobile](/screens/IMG_6537.JPG)

## How to Use

MobileForm can only be used with the new menu layout. Ensure that the "Use new menu and workflow management." setting is set to either 'Top' or 'Bottom'.

1. Create a group, and change its title to "Mobile Form" or "Mobile UI".
   - You can change the title of a group by right-clicking it, clicking "Edit Group", then "Title".
2. Inside the group, put nodes you want to add to the form.
   - The top left corner of the node must be contained in the group.
   - Rows will be determined based on top position of nodes.
3. Save the workflow and refresh the page. Click the sidebar button with mobile phone icon to see the form.

Simple primitive nodes for numbers and text works the best. Other nodes may or may not work.

If the MobileForm icon is not visible, then try adding `#mobile` to the URL and refreshing the page.

With [Pysssss](https://github.com/pythongosssss/ComfyUI-Custom-Scripts) extension you can easily view the generated images.

## Installation

At the `custom_nodes` directory of your ComfyUI installation, clone this repository, which can be done via following git command.

```bash
git clone https://github.com/123jimin/MobileForm-topBarIcon
```
## What does not work
The toggle buttons.
